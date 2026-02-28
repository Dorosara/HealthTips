import React, { useState } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import { Loader2, Copy, Check, Sparkles, FileText, ImageIcon, PlayCircle, ChevronRight, Search, History, Trash2, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface SEOData {
  titles: string[];
  descriptions: string[];
  tags: string[];
  keywords: string[];
}

interface Idea {
  title: string;
  healthFocus: string;
  foodType: string;
  mainTakeaway: string;
  visualStyle: string;
  characterDescription: string;
  seo?: SEOData;
}

interface ScriptScene {
  sceneNumber: number;
  characterName: string;
  dialogue: string;
}

interface Script {
  intro: string;
  scenes: ScriptScene[];
}

interface VisualPrompt {
  sceneNumber: number;
  textToImagePrompt: string;
  imageToVideoPrompt: string;
}

interface CoverScene {
  textToImagePrompt: string;
  imageToVideoPrompt: string;
}

interface GeneratedContent {
  script: Script;
  visualPrompts: VisualPrompt[];
  coverScene: CoverScene;
  seo?: SEOData;
}

interface HistoryItem {
  id: string;
  timestamp: number;
  idea: Idea;
  content: GeneratedContent;
}

const CopyButton = ({ text, label = "Copy", primary = false }: { text: string, label?: string, primary?: boolean }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button 
      onClick={handleCopy} 
      className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
        primary 
          ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm' 
          : 'text-zinc-600 bg-zinc-100 hover:bg-zinc-200'
      }`}
    >
      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      {copied ? 'Copied!' : label}
    </button>
  );
}

const formatScript = (script: Script) => {
  let output = `Intro:\n${script.intro}\n\n`;
  script.scenes.forEach(scene => {
    output += `Scene ${scene.sceneNumber} – ${scene.characterName}:\n"${scene.dialogue}"\n\n`;
  });
  return output.trim();
};

const formatVisualPrompts = (prompts: VisualPrompt[]) => {
  let output = '';
  prompts.forEach(prompt => {
    output += `Scene ${prompt.sceneNumber} →\n\n`;
    output += `\`\`\`\n${prompt.textToImagePrompt}\n\`\`\`\n\n`;
    output += `\`\`\`\n${prompt.imageToVideoPrompt}\n\`\`\`\n\n`;
  });
  return output.trim();
};

const formatCoverScene = (cover: CoverScene) => {
  let output = `Cover Scene – Text-to-Image Prompt\n\n\`\`\`\n${cover.textToImagePrompt}\n\`\`\`\n\n`;
  output += `Cover Scene – Image-to-Video Prompt\n\n\`\`\`\n${cover.imageToVideoPrompt}\n\`\`\``;
  return output;
};

const formatSEO = (seo: SEOData) => {
  let output = `SEO Titles (A/B Testing):\n`;
  seo.titles.forEach((title, i) => output += `${i + 1}. ${title}\n`);
  
  output += `\nSEO Descriptions (A/B Testing):\n`;
  seo.descriptions.forEach((desc, i) => output += `Option ${i + 1}:\n${desc}\n\n`);
  
  output += `Tags: ${seo.tags.join(', ')}\n\nKeywords: ${seo.keywords.join(', ')}`;
  return output.trim();
};

const formatFullOutput = (content: GeneratedContent, idea: Idea) => {
  const seoData = content.seo || idea.seo;
  return `🟢 PART 2 — SCRIPT\n\n${formatScript(content.script)}\n\n🟢 PART 3 — SCENE VISUAL PROMPTS\n\n${formatVisualPrompts(content.visualPrompts)}\n\n🟢 PART 4 — COVER SCENE\n\n${formatCoverScene(content.coverScene)}${seoData ? `\n\n🟢 PART 5 — SEO METADATA\n\n${formatSEO(seoData)}` : ''}`;
};

export default function App() {
  const [topicInput, setTopicInput] = useState<number>(5);
  const [isGeneratingIdeas, setIsGeneratingIdeas] = useState(false);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [selectedIdea, setSelectedIdea] = useState<Idea | null>(null);
  const [isGeneratingContent, setIsGeneratingContent] = useState(false);
  const [generatedContent, setGeneratedContent] = useState<GeneratedContent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('health_shorts_history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const handleDeleteHistory = (id: string) => {
    setHistory(prev => {
      const updated = prev.filter(item => item.id !== id);
      localStorage.setItem('health_shorts_history', JSON.stringify(updated));
      return updated;
    });
    if (selectedIdea && history.find(item => item.id === id)?.idea.title === selectedIdea.title) {
      setSelectedIdea(null);
      setGeneratedContent(null);
    }
  };

  const handleLoadHistory = (item: HistoryItem) => {
    setSelectedIdea(item.idea);
    setGeneratedContent(item.content);
    setShowHistory(false);
    setIdeas([]);
  };

  const handleGenerateIdeas = async () => {
    setIsGeneratingIdeas(true);
    setError(null);
    setIdeas([]);
    setSelectedIdea(null);
    setGeneratedContent(null);

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `You are a viral YouTube Shorts health content ideation engine specialized in "Talking Object Health AI Videos" where fruits, vegetables, seeds, and superfoods become human-like characters inside the body.

Generate ${topicInput} health-niche talking-object AI video topic ideas.

Each idea must:
• Clearly mention the health focus (digestion, fat burning, immunity, energy, hormones, skin, heart, blood health, etc.)
• Mention the type of food involved (fruit, vegetable, seed, superfood)
• Clearly state the viewer takeaway
• Include a brief description of the visual style (e.g., bright, cinematic, neon, microscopic)
• Describe the potential talking object characters (e.g., a wise old walnut, an energetic blueberry)
• Be short
• Be scroll-stopping
• Be optimized for YouTube Shorts
• Avoid medical claims
• Be viral-ready
• Include SEO-friendly, high-traffic, low-competition keywords (generate at least 15-20 relevant keywords), 3 title variations for A/B testing, tags, and 2 description variations for the generated YouTube Short idea.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                healthFocus: { type: Type.STRING },
                foodType: { type: Type.STRING },
                mainTakeaway: { type: Type.STRING },
                visualStyle: { type: Type.STRING },
                characterDescription: { type: Type.STRING },
                seo: {
                  type: Type.OBJECT,
                  properties: {
                    titles: { type: Type.ARRAY, items: { type: Type.STRING } },
                    descriptions: { type: Type.ARRAY, items: { type: Type.STRING } },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                    keywords: { type: Type.ARRAY, items: { type: Type.STRING } }
                  },
                  required: ["titles", "descriptions", "tags", "keywords"]
                }
              },
              required: ["title", "healthFocus", "foodType", "mainTakeaway", "visualStyle", "characterDescription", "seo"]
            }
          }
        }
      });
      
      if (response.text) {
         setIdeas(JSON.parse(response.text));
      } else {
         setError("Failed to generate ideas. Please try again.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred while generating ideas.");
    } finally {
      setIsGeneratingIdeas(false);
    }
  };

  const handleSelectIdea = async (idea: Idea) => {
    setSelectedIdea(idea);
    setIsGeneratingContent(true);
    setGeneratedContent(null);
    setError(null);

    try {
      const prompt = `You are a viral YouTube Shorts health content script and prompt engine specialized in "Talking Object Health AI Videos".

Based on this idea:
Title: ${idea.title}
Health Focus: ${idea.healthFocus}
Food Type: ${idea.foodType}
Main Takeaway: ${idea.mainTakeaway}

Generate the script, scene visual prompts, and cover scene prompts.

Rules for Script:
• Start with ONE intro line telling viewers what they will learn
• After intro -> Only scenes
• Only ONE character speaks per scene
• NO narration
• NO dialogue between characters
• Each character speaks ONE line only
• Calm, friendly, reassuring tone
• First-person intro style ("Hello, I am...")
• Simple English
• Avoid medical claims
• Share general wellness tips only
• Keep lines short but meaningful

Rules for Scene Visual Prompts:
• Generate visual prompts for EVERY scene strictly based on the dialogue.
• Text-to-Image Prompt Requirements: Cute Pixar-style anthropomorphic fruit/vegetable, round expressive eyes, smiling lips, small soft body proportions, child-friendly medical/helper look if relevant, inside highly detailed realistic 3D human organ matching dialogue perfectly, character actively performing exact action described, use visible symbolic tool, include multiple mini background versions of same character, warm cinematic lighting, shallow depth of field, ultra-clean textures, educational and positive mood, vertical 9:16 framing.
• Image-to-Video Prompt Requirements: Same character, lip-sync-ready mouth, exact dialogue line from script, matching emotion, subtle body/arm movement, visible animated effect (glow, cleansing, hydration, fat melting etc.), mini background characters working, slow cinematic camera movement, vertical 9:16, consistent character design, calm educational tone.

Rules for Cover Scene:
• Cover Requirements: All characters together, same Pixar-style design, inside stylized organ environment relevant to topic, each holding symbolic tool, sparkle particle effects around the characters, large playful overlay title text: "${idea.title}", bold, cartoonish, high-contrast font, glow outline, wavy effect, curved or dynamic, Instagram Reel cover style, readable at small size, vibrant colors, cinematic lighting, vertical 9:16, ultra-clean textures.
• Image-to-Video Cover Requirements: All characters move subtly, perfect lip-sync line: "We are the ${idea.title}", hand motions, playful bounce, animated effects, slow zoom camera, high-energy opening vibe, consistent design, subtle wavy animation on the overlay text, sparkling and floating particle effects.
`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              script: {
                type: Type.OBJECT,
                properties: {
                  intro: { type: Type.STRING },
                  scenes: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        sceneNumber: { type: Type.INTEGER },
                        characterName: { type: Type.STRING },
                        dialogue: { type: Type.STRING }
                      },
                      required: ["sceneNumber", "characterName", "dialogue"]
                    }
                  }
                },
                required: ["intro", "scenes"]
              },
              visualPrompts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    sceneNumber: { type: Type.INTEGER },
                    textToImagePrompt: { type: Type.STRING },
                    imageToVideoPrompt: { type: Type.STRING }
                  },
                  required: ["sceneNumber", "textToImagePrompt", "imageToVideoPrompt"]
                }
              },
              coverScene: {
                type: Type.OBJECT,
                properties: {
                  textToImagePrompt: { type: Type.STRING },
                  imageToVideoPrompt: { type: Type.STRING }
                },
                required: ["textToImagePrompt", "imageToVideoPrompt"]
              }
            },
            required: ["script", "visualPrompts", "coverScene"]
          }
        }
      });

      if (response.text) {
         const parsedContent = JSON.parse(response.text);
         setGeneratedContent(parsedContent);
         
         const newHistoryItem: HistoryItem = {
           id: Date.now().toString(),
           timestamp: Date.now(),
           idea: idea,
           content: parsedContent
         };
         setHistory(prev => {
           const updated = [newHistoryItem, ...prev];
           localStorage.setItem('health_shorts_history', JSON.stringify(updated));
           return updated;
         });
      } else {
         setError("Failed to generate content. Please try again.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred while generating content.");
    } finally {
      setIsGeneratingContent(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans selection:bg-emerald-200">
      <div className="max-w-4xl mx-auto p-6 space-y-12 pb-24 pt-12">
        {/* Header */}
        <div className="text-center space-y-4 relative">
          <button 
            onClick={() => setShowHistory(!showHistory)}
            className="absolute right-0 top-0 flex items-center gap-2 px-4 py-2 bg-white border border-zinc-200 rounded-xl text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 transition-colors shadow-sm font-medium"
          >
            {showHistory ? <ArrowLeft className="w-4 h-4" /> : <History className="w-4 h-4" />}
            {showHistory ? 'Back to Generator' : 'History'}
          </button>
          
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 mb-2 shadow-sm">
            <Sparkles className="w-8 h-8" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-zinc-900">Viral Health Shorts Generator</h1>
          <p className="text-lg text-zinc-600 max-w-2xl mx-auto">Generate ideas, scripts, and AI prompts for "Talking Object" health videos optimized for YouTube Shorts.</p>
        </div>

        {showHistory ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <h2 className="text-2xl font-semibold flex items-center gap-3">
              <History className="w-6 h-6 text-emerald-600" />
              Generation History
            </h2>
            
            {history.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-3xl border border-zinc-200 shadow-sm">
                <History className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
                <p className="text-zinc-500 font-medium text-lg">No history yet.</p>
                <p className="text-zinc-400">Generate some ideas to see them here!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {history.map((item) => (
                  <div key={item.id} className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm hover:shadow-md transition-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="font-bold text-lg text-zinc-900">{item.idea.title}</h3>
                        <span className="text-xs font-medium px-2 py-1 bg-zinc-100 text-zinc-600 rounded-md">
                          {new Date(item.timestamp).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm text-zinc-600 line-clamp-2">{item.idea.mainTakeaway}</p>
                      <div className="flex gap-2 text-xs font-medium text-zinc-500">
                        <span className="px-2 py-1 bg-emerald-50 text-emerald-700 rounded-md">Focus: {item.idea.healthFocus}</span>
                        <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded-md">Food: {item.idea.foodType}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => handleLoadHistory(item)}
                        className="px-4 py-2 bg-emerald-100 text-emerald-700 hover:bg-emerald-200 font-medium rounded-xl transition-colors flex items-center gap-2"
                      >
                        <FileText className="w-4 h-4" />
                        View
                      </button>
                      <button 
                        onClick={() => handleDeleteHistory(item.id)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                        title="Delete from history"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        ) : (
          <>
            {/* Step 1: Input */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-zinc-200 flex flex-col sm:flex-row items-end gap-4">
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium text-zinc-700 mb-2">Number of Ideas to Generate</label>
            <input 
              type="number" 
              min="1" 
              max="10" 
              value={topicInput} 
              onChange={(e) => setTopicInput(parseInt(e.target.value) || 1)}
              className="w-full px-4 py-3 rounded-xl border border-zinc-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-lg"
            />
          </div>
          <button 
            onClick={handleGenerateIdeas}
            disabled={isGeneratingIdeas}
            className="w-full sm:w-auto px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-70 shadow-sm text-lg"
          >
            {isGeneratingIdeas ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
            {isGeneratingIdeas ? 'Generating...' : 'Generate Ideas'}
          </button>
        </div>

        {/* Error Display */}
        {error && (
          <div className="p-4 bg-red-50 text-red-700 rounded-xl border border-red-200 flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
            <p className="font-medium">{error}</p>
          </div>
        )}

        {/* Step 2: Ideas Grid */}
        {ideas.length > 0 && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <h2 className="text-2xl font-semibold flex items-center gap-3">
              <span className="flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 text-sm font-bold">2</span>
              Select an Idea
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ideas.map((idea, idx) => (
                <div 
                  key={idx}
                  onClick={() => handleSelectIdea(idea)}
                  className={`p-6 rounded-2xl border cursor-pointer transition-all ${selectedIdea === idea ? 'border-emerald-500 bg-emerald-50/50 shadow-md ring-1 ring-emerald-500' : 'border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-sm'}`}
                >
                  <h3 className="font-bold text-lg mb-4 text-zinc-900 leading-tight">{idea.title}</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-start gap-2">
                      <span className="font-semibold text-zinc-500 w-16 shrink-0">Focus:</span>
                      <span className="text-zinc-800">{idea.healthFocus}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="font-semibold text-zinc-500 w-16 shrink-0">Food:</span>
                      <span className="text-zinc-800">{idea.foodType}</span>
                    </div>
                    <div className="flex items-start gap-2 pt-3 mt-3 border-t border-zinc-100">
                      <span className="font-semibold text-zinc-500 w-16 shrink-0">Takeaway:</span>
                      <span className="text-zinc-800 font-medium">{idea.mainTakeaway}</span>
                    </div>
                    <div className="flex items-start gap-2 pt-3 mt-3 border-t border-zinc-100">
                      <span className="font-semibold text-zinc-500 w-20 shrink-0">Characters:</span>
                      <span className="text-zinc-800 text-sm">{idea.characterDescription}</span>
                    </div>
                    <div className="flex items-start gap-2 pt-2">
                      <span className="font-semibold text-zinc-500 w-20 shrink-0">Visuals:</span>
                      <span className="text-zinc-800 text-sm">{idea.visualStyle}</span>
                    </div>
                    {idea.seo && (
                      <div className="pt-3 mt-3 border-t border-zinc-100 space-y-2">
                        <div className="flex items-start gap-2">
                          <span className="font-semibold text-zinc-500 w-16 shrink-0">SEO Title:</span>
                          <span className="text-zinc-800 font-medium">{idea.seo.titles[0]}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="font-semibold text-zinc-500 w-16 shrink-0">Keywords:</span>
                          <div className="flex flex-wrap gap-1">
                            {idea.seo.keywords.slice(0, 5).map((kw, i) => (
                              <span key={i} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-medium border border-blue-100">{kw}</span>
                            ))}
                            {idea.seo.keywords.length > 5 && (
                              <span className="px-1.5 py-0.5 text-zinc-500 text-[10px] font-medium">+{idea.seo.keywords.length - 5} more</span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Step 3: Loading Content */}
        {isGeneratingContent && (
          <div className="py-24 text-center space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-emerald-600 mx-auto" />
            <p className="text-zinc-500 font-medium animate-pulse">Writing script and generating visual prompts...</p>
          </div>
        )}

        {/* Step 4: Generated Content */}
        {generatedContent && selectedIdea && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8 pt-8 border-t border-zinc-200"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-900 text-white p-6 rounded-2xl shadow-lg">
              <div>
                <h2 className="text-2xl font-bold mb-1">Generated Content</h2>
                <p className="text-zinc-400 text-sm">Based on: "{selectedIdea.title}"</p>
              </div>
              <CopyButton text={formatFullOutput(generatedContent, selectedIdea)} label="Copy Full Output" primary />
            </div>

            {/* Script */}
            <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-sm">
              <div className="bg-zinc-50 px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
                <h3 className="text-lg font-semibold flex items-center gap-2"><FileText className="w-5 h-5 text-emerald-600"/> Script</h3>
                <CopyButton text={formatScript(generatedContent.script)} />
              </div>
              <div className="p-6 space-y-4">
                <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-100">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 mb-1">Intro</p>
                  <p className="text-zinc-900 text-lg">{generatedContent.script.intro}</p>
                </div>
                {generatedContent.script.scenes.map(scene => (
                  <div key={scene.sceneNumber} className="p-4 bg-zinc-50 rounded-xl border border-zinc-100">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1">Scene {scene.sceneNumber} • {scene.characterName}</p>
                    <p className="text-zinc-900 font-medium text-lg">"{scene.dialogue}"</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Visual Prompts */}
            <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-sm">
              <div className="bg-zinc-50 px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
                <h3 className="text-lg font-semibold flex items-center gap-2"><ImageIcon className="w-5 h-5 text-blue-600"/> Scene Visual Prompts</h3>
                <CopyButton text={formatVisualPrompts(generatedContent.visualPrompts)} />
              </div>
              <div className="p-6 space-y-8">
                {generatedContent.visualPrompts.map(prompt => (
                  <div key={prompt.sceneNumber} className="space-y-3">
                    <h4 className="font-bold text-zinc-900 border-b pb-2">Scene {prompt.sceneNumber}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Text-to-Image Prompt</p>
                        <div className="bg-zinc-900 text-zinc-300 p-4 rounded-xl font-mono text-sm whitespace-pre-wrap">
                          {prompt.textToImagePrompt}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Image-to-Video Prompt</p>
                        <div className="bg-zinc-900 text-zinc-300 p-4 rounded-xl font-mono text-sm whitespace-pre-wrap">
                          {prompt.imageToVideoPrompt}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cover Scene */}
            <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-sm">
              <div className="bg-zinc-50 px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
                <h3 className="text-lg font-semibold flex items-center gap-2"><PlayCircle className="w-5 h-5 text-purple-600"/> Cover Scene</h3>
                <CopyButton text={formatCoverScene(generatedContent.coverScene)} />
              </div>
              <div className="p-6 space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Text-to-Image Prompt</p>
                  <div className="bg-zinc-900 text-zinc-300 p-4 rounded-xl font-mono text-sm whitespace-pre-wrap">
                    {generatedContent.coverScene.textToImagePrompt}
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Image-to-Video Prompt</p>
                  <div className="bg-zinc-900 text-zinc-300 p-4 rounded-xl font-mono text-sm whitespace-pre-wrap">
                    {generatedContent.coverScene.imageToVideoPrompt}
                  </div>
                </div>
              </div>
            </div>

            {/* SEO Metadata */}
            {(generatedContent.seo || selectedIdea.seo) && (
              <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-sm">
                <div className="bg-zinc-50 px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
                  <h3 className="text-lg font-semibold flex items-center gap-2"><Search className="w-5 h-5 text-orange-600"/> SEO Metadata</h3>
                  <CopyButton text={formatSEO(generatedContent.seo || selectedIdea.seo!)} />
                </div>
                <div className="p-6 space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">SEO Titles (A/B Testing)</p>
                    <div className="space-y-2">
                      {(generatedContent.seo || selectedIdea.seo!).titles.map((title, i) => (
                        <div key={i} className="flex items-start gap-3 p-3 bg-zinc-50 rounded-xl border border-zinc-100">
                          <span className="flex items-center justify-center w-6 h-6 rounded-full bg-zinc-200 text-zinc-600 text-xs font-bold shrink-0">{i + 1}</span>
                          <p className="text-zinc-900 font-medium">{title}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Descriptions (A/B Testing)</p>
                    <div className="space-y-3">
                      {(generatedContent.seo || selectedIdea.seo!).descriptions.map((desc, i) => (
                        <div key={i} className="bg-zinc-50 text-zinc-800 p-4 rounded-xl text-sm whitespace-pre-wrap border border-zinc-100">
                          <p className="text-xs font-bold text-zinc-400 mb-2 uppercase">Option {i + 1}</p>
                          {desc}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Tags</p>
                      <div className="flex flex-wrap gap-2">
                        {(generatedContent.seo || selectedIdea.seo!).tags.map((tag, i) => (
                          <span key={i} className="px-2 py-1 bg-orange-50 text-orange-700 rounded-md text-xs font-medium border border-orange-100">{tag}</span>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Keywords</p>
                      <div className="flex flex-wrap gap-2">
                        {(generatedContent.seo || selectedIdea.seo!).keywords.map((keyword, i) => (
                          <span key={i} className="px-2 py-1 bg-blue-50 text-blue-700 rounded-md text-xs font-medium border border-blue-100">{keyword}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

          </motion.div>
        )}
        </>
        )}
      </div>
    </div>
  );
}
