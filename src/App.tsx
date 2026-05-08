/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Menu, 
  X, 
  BookOpen, 
  History, 
  Bookmark, 
  Share2, 
  ChevronRight, 
  Volume2, 
  Code, 
  ExternalLink,
  Sparkles,
  TrendingUp,
  Award,
  ArrowLeft
} from 'lucide-react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { type WordData, type Category } from './types';
import { fetchWordDefinition } from './services/geminiService';
import { DATABASE, COMMON_WORDS } from './constants';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const CATEGORIES: Category[] = [
  'All', 
  'Data Structures', 
  'Algorithms', 
  'Web Development', 
  'AI & ML', 
  'Systems & Networking'
];

export default function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [currentResult, setCurrentResult] = useState<WordData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Persistence
  useEffect(() => {
    const savedHistory = localStorage.getItem('lexicode_history');
    const savedBookmarks = localStorage.getItem('lexicode_bookmarks');
    if (savedHistory) setHistory(JSON.parse(savedHistory));
    if (savedBookmarks) setBookmarks(JSON.parse(savedBookmarks));
  }, []);

  const addToHistory = (query: string) => {
    const newHistory = [query, ...history.filter(h => h !== query)].slice(0, 10);
    setHistory(newHistory);
    localStorage.setItem('lexicode_history', JSON.stringify(newHistory));
  };

  const handleSearch = async (e?: React.FormEvent, term?: string) => {
    if (e) e.preventDefault();
    const queryTerm = term || searchQuery;
    if (!queryTerm.trim()) return;

    localStorage.setItem('lexicode_last_search', queryTerm);
    setIsLoading(true);
    setError(null);
    try {
      // 0. Check local database first to save API calls
      const normalizedQuery = queryTerm.trim().toLowerCase();
      if (DATABASE[normalizedQuery]) {
        const wordData = { ...DATABASE[normalizedQuery] };
        
        // Still fetch image for local words if they don't have one
        if (!wordData.imageUrl) {
          try {
            const imgRes = await axios.get(`/api/images?query=${encodeURIComponent(wordData.word)}`);
            wordData.imageUrl = imgRes.data.imageUrl;
          } catch (imgErr) {
            console.error("Image fetch error for local word:", imgErr);
          }
        }
        
        setCurrentResult(wordData);
        addToHistory(wordData.word);
        setSearchQuery('');
        return;
      }

      // 1. Fetch AI Definition from Frontend Service if not in local DB
      const wordData = await fetchWordDefinition(queryTerm, selectedCategory);

      // 2. Fetch Image from Backend Proxy (Wikipedia)
      const imgRes = await axios.get(`/api/images?query=${encodeURIComponent(wordData.word)}`);
      wordData.imageUrl = imgRes.data.imageUrl;

      setCurrentResult(wordData);
      addToHistory(wordData.word);
      setSearchQuery('');
    } catch (err: any) {
      console.error(err);
      if (err.message?.includes('503') || err.message?.includes('high demand') || err.message?.includes('UNAVAILABLE')) {
        setError("AI SERVICE OVERLOADED: The Gemini API is currently experiencing high demand. Please try searching for one of the pre-defined terms in our Encyclopedia below while you wait, or try again in a minute.");
      } else {
        setError(err.message || "Could not find a definition for that term. Try another word.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const toggleBookmark = (word: string) => {
    const newBookmarks = bookmarks.includes(word) 
      ? bookmarks.filter(b => b !== word)
      : [...bookmarks, word];
    setBookmarks(newBookmarks);
    localStorage.setItem('lexicode_bookmarks', JSON.stringify(newBookmarks));
  };

  return (
    <div className="min-h-screen flex flex-col font-sans relative overflow-hidden">
      {/* Background Blobs */}
      <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-200 rounded-full blur-[100px] opacity-40 -z-10" />
      <div className="absolute bottom-[-5%] left-[-5%] w-[400px] h-[400px] bg-pink-200 rounded-full blur-[100px] opacity-40 -z-10" />

      {/* Navbar */}
      <nav className="sticky top-0 z-50 h-16 flex items-center glass border-b border-white/40">
        <div className="max-w-7xl mx-auto w-full px-4 md:px-10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 gradient-bg rounded-lg flex items-center justify-center text-white font-display font-bold text-lg shadow-md">
              L
            </div>
            <span className="font-display font-extrabold text-xl tracking-tight text-slate-900">
              Lexi<span className="font-medium gradient-text">Code</span>
            </span>
          </div>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-8">
            <button className="text-sm font-semibold text-purple-600 border-b-2 border-purple-600 pb-0.5">Home</button>
            <button className="text-sm font-semibold text-slate-600 hover:text-purple-600 transition-colors">Categories</button>
            <button className="text-sm font-semibold text-slate-600 hover:text-purple-600 transition-colors">About</button>
            <button className="text-sm font-semibold text-slate-600 hover:text-purple-600 transition-colors">Login</button>
          </div>

          {/* Mobile Menu Toggle */}
          <button 
            className="md:hidden p-2 text-slate-600"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </nav>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative pt-12 pb-16 md:pt-20 md:pb-24 px-4">
          <div className="max-w-4xl mx-auto text-center flex flex-col items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className="font-display text-5xl md:text-7xl font-black text-slate-900 mb-6 leading-tight tracking-tight">
                <span className="gradient-text">LexiCode</span>
              </h1>
              <p className="text-lg text-slate-600 mb-10 max-w-2xl mx-auto leading-relaxed font-medium">
                The ultimate dictionary for Computer Science and Engineering. Accurate, student-friendly, and technically precise.
              </p>
            </motion.div>

            {/* Immersive Search Bar */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="w-full relative group max-w-2xl mx-auto"
            >
              <div className="absolute -inset-1 bg-gradient-to-r from-purple-400 to-pink-400 rounded-[24px] blur opacity-25 group-focus-within:opacity-50 transition duration-300"></div>
              <form 
                onSubmit={handleSearch}
                className="relative flex items-center bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-lg px-2 group-focus-within:bg-white/90 transition-all"
              >
                <div className="flex-1 flex items-center px-4 py-4">
                  <Search className="w-6 h-6 text-slate-400 mr-4" />
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search algorithm, data structure, or coding concept..."
                    className="w-full bg-transparent border-none focus:ring-0 text-lg outline-none placeholder:text-slate-400 font-medium"
                  />
                </div>
                <button 
                  type="submit"
                  disabled={isLoading}
                  className="px-8 py-3 bg-gradient-to-r from-purple-600 to-pink-500 text-white font-bold rounded-xl shadow-md hover:shadow-lg transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
                >
                  {isLoading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    "Search"
                  )}
                </button>
              </form>
            </motion.div>

            {/* Trending / Category Tabs */}
            <div className="mt-8 overflow-x-auto no-scrollbar flex items-center justify-center gap-3 px-4">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "whitespace-nowrap px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-300",
                    selectedCategory === cat 
                      ? "bg-purple-600 text-white shadow-md" 
                      : "bg-white/80 border border-purple-100 text-slate-600 hover:bg-purple-50"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Content Area */}
        <section className="max-w-7xl mx-auto px-4 py-12">
          <AnimatePresence mode="wait">
            {error && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="max-w-2xl mx-auto p-8 bg-red-50 border border-red-100 rounded-[2.5rem] text-center shadow-xl shadow-red-100/50"
              >
                <div className="w-14 h-14 bg-red-100 rounded-2xl flex items-center justify-center text-red-600 mx-auto mb-6">
                  <X className="w-8 h-8" />
                </div>
                <h3 className="text-red-900 font-display font-bold text-xl mb-3">
                  {error.includes('AI SERVICE OVERLOADED') ? "High Traffic Detected" : "Search Error"}
                </h3>
                <p className="text-red-700/80 font-medium leading-relaxed mb-6">{error}</p>
                <div className="flex justify-center gap-3">
                  <button 
                    onClick={() => {
                      const lastSearch = localStorage.getItem('lexicode_last_search');
                      if (lastSearch) handleSearch(undefined, lastSearch);
                    }}
                    className="px-6 py-2 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-200"
                  >
                    Try Again
                  </button>
                  <button 
                    onClick={() => setError(null)}
                    className="px-6 py-2 bg-white text-red-600 border border-red-200 font-bold rounded-xl hover:bg-red-50 transition-colors"
                  >
                    Dismiss
                  </button>
                </div>
              </motion.div>
            )}

            {isLoading && (
              <motion.div 
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center py-20"
              >
                <div className="relative w-20 h-20">
                  <div className="absolute inset-0 border-4 border-primary-main/20 rounded-full shadow-[0_0_20px_rgba(147,51,234,0.1)]" />
                  <div className="absolute inset-0 border-4 border-primary-main border-t-transparent rounded-full animate-spin" />
                </div>
                <p className="mt-6 text-slate-500 font-medium animate-pulse">LexiCode AI is consulting academic sources...</p>
              </motion.div>
            )}

            {!isLoading && !currentResult && !error && (
              <motion.div 
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="grid grid-cols-1 md:grid-cols-3 gap-8 py-10"
              >
                {/* Visual placeholders for home state */}
                <div className="p-8 bg-white border border-slate-200 rounded-[2.5rem] shadow-sm hover:shadow-xl transition-all duration-500 group">
                  <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <TrendingUp />
                  </div>
                  <h3 className="font-display font-bold text-xl mb-2 text-slate-900">Trending Topics</h3>
                  <p className="text-slate-500 mb-4 text-sm leading-relaxed">See what other students are researching lately.</p>
                  <div className="flex flex-wrap gap-2">
                    {['Blockchain', 'Microservices', 'GraphQL'].map(tag => (
                      <span key={tag} className="px-3 py-1 bg-slate-50 text-slate-600 text-xs font-semibold rounded-lg">#{tag}</span>
                    ))}
                  </div>
                </div>

                <div className="p-8 bg-white border border-slate-200 rounded-[2.5rem] shadow-sm hover:shadow-xl transition-all duration-500 group">
                  <div className="w-14 h-14 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <History />
                  </div>
                  <h3 className="font-display font-bold text-xl mb-2 text-slate-900">Your History</h3>
                  <p className="text-slate-500 mb-4 text-sm leading-relaxed">Quickly jump back into your recent searches.</p>
                  <div className="flex flex-col gap-2">
                    {history.length > 0 ? history.slice(0, 3).map(h => (
                      <button key={h} onClick={() => handleSearch(undefined, h)} className="text-left text-sm text-primary-main font-medium hover:underline flex items-center gap-2">
                         <ChevronRight className="w-3 h-3" /> {h}
                      </button>
                    )) : <p className="text-xs text-slate-400">No history yet.</p>}
                  </div>
                </div>

                <div className="p-8 bg-white border border-slate-200 rounded-[2.5rem] shadow-sm hover:shadow-xl transition-all duration-500 group">
                  <div className="w-14 h-14 bg-pink-50 text-pink-600 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <Award />
                  </div>
                  <h3 className="font-display font-bold text-xl mb-2 text-slate-900">Quick Tips</h3>
                  <p className="text-slate-500 mb-4 text-sm leading-relaxed">"Search for 'Complexity' to learn about O(n) notation!"</p>
                </div>

                {/* Common Terms / Encyclopedia Browser */}
                <div className="md:col-span-3 mt-12 bg-white/40 backdrop-blur-xl rounded-[2.5rem] border border-white/60 p-8 md:p-12 shadow-xl shadow-purple-200/20">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                    <div>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-100 text-purple-600 text-[10px] font-bold uppercase tracking-wider mb-3">
                        <TrendingUp className="w-3 h-3" />
                        Integrated Encyclopedia
                      </div>
                      <h3 className="font-display font-black text-3xl text-slate-900">Academic Quick-Look</h3>
                      <p className="text-slate-500 text-sm mt-2 font-medium">Browse 50+ essential Computer Science concepts with LexiCode.</p>
                    </div>
                    <div className="relative w-full md:w-80">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input 
                        type="text"
                        placeholder="Filter encyclopedia..."
                        className="w-full pl-11 pr-4 py-3 bg-white/50 border border-slate-200 rounded-2xl text-sm focus:bg-white focus:ring-2 focus:ring-purple-200 transition-all outline-none"
                        onChange={(e) => {
                          const val = e.target.value.toLowerCase();
                          // Local filtering for the UI
                          setSearchQuery(e.target.value);
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {COMMON_WORDS.filter(w => w.toLowerCase().includes(searchQuery.toLowerCase())).map((term, i) => (
                      <motion.button
                        key={term}
                        whileHover={{ y: -4, scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => handleSearch(undefined, term)}
                        className="group relative p-5 bg-white border border-slate-100 rounded-3xl text-left hover:border-purple-300 hover:shadow-xl hover:shadow-purple-100 transition-all flex flex-col gap-3"
                      >
                        <div className="flex items-center justify-between">
                          <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-display font-bold text-xs group-hover:bg-purple-600 group-hover:text-white transition-colors">
                            {term[0].toUpperCase()}
                          </div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{DATABASE[term]?.category || 'General'}</span>
                        </div>
                        <div>
                          <h4 className="font-display font-bold text-slate-900 group-hover:text-purple-700 transition-colors">{DATABASE[term]?.word || term}</h4>
                          <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                            {DATABASE[term]?.summary || DATABASE[term]?.definition || 'Click to explore this concept...'}
                          </p>
                        </div>
                        <div className="mt-auto pt-3 border-t border-slate-50 flex items-center justify-between">
                          <span className="text-[9px] font-black text-purple-400 group-hover:text-purple-600">VIEW FULL SPECS</span>
                          <ChevronRight className="w-3 h-3 text-slate-300 group-hover:text-purple-500 transition-transform group-hover:translate-x-1" />
                        </div>
                      </motion.button>
                    ))}
                  </div>

                  {COMMON_WORDS.filter(w => w.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 && (
                    <div className="py-20 text-center">
                      <p className="text-slate-400 font-medium">No concepts found matching your filter.</p>
                      <button onClick={() => setSearchQuery('')} className="mt-4 text-primary-main font-bold text-sm underline decoration-2 underline-offset-4">Clear filter</button>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {currentResult && !isLoading && !error && (
              <motion.div 
                key="result"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Back Button */}
                <button 
                  onClick={() => setCurrentResult(null)}
                  className="flex items-center gap-2 text-slate-500 hover:text-purple-600 font-bold text-sm transition-colors group mb-2"
                >
                  <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center group-hover:bg-purple-100 transition-colors">
                    <ArrowLeft className="w-4 h-4" />
                  </div>
                  Back to Home
                </button>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                {/* Result Left Content */}
                <div className="lg:col-span-8 space-y-10">
                  {/* Main Definition Card */}
                  <div className="glass-card rounded-[2.5rem] p-8 md:p-12">
                    <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
                      <div>
                        <div className="flex items-center gap-3 mb-1">
                          <h2 className="font-display text-4xl md:text-5xl font-black text-slate-900 tracking-tight">{currentResult.word || "Unknown Term"}</h2>
                          <span className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-bold text-slate-500 uppercase tracking-widest">Technical Term</span>
                        </div>
                        <p className="text-purple-600 font-medium italic text-sm">{currentResult.category || "General"} {currentResult.pronunciation ? `/ ${currentResult.pronunciation}` : ''}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => toggleBookmark(currentResult.word)}
                          className={cn(
                            "p-3 rounded-2xl transition-all border",
                            bookmarks.includes(currentResult.word) 
                              ? "bg-primary-main text-white border-primary-main shadow-lg" 
                              : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100"
                          )}
                        >
                          <Bookmark className={cn("w-6 h-6", bookmarks.includes(currentResult.word) && "fill-current")} />
                        </button>
                        <button className="p-3 bg-slate-50 text-slate-500 border border-slate-200 rounded-2xl hover:bg-slate-100 transition-all">
                          <Share2 className="w-6 h-6" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xl font-medium text-slate-700 leading-relaxed mb-8">
                      {currentResult.definition}
                    </p>

                    <div className="prose prose-slate max-w-none prose-p:text-lg prose-p:leading-relaxed prose-p:text-slate-600 mb-10">
                      <ReactMarkdown>{currentResult.detailedExplanation}</ReactMarkdown>
                    </div>

                    {currentResult.codeExample && (
                      <div className="bg-slate-900 rounded-[1.5rem] p-6 font-mono text-sm leading-relaxed text-indigo-200 overflow-hidden mb-8">
                        <div className="flex justify-between items-center mb-3 border-b border-slate-800 pb-2">
                          <span className="text-xs text-slate-400">Implementation Example</span>
                          <span className="text-xs text-slate-500 uppercase tracking-tighter">Reference Code</span>
                        </div>
                        <div className="overflow-x-auto">
                          <ReactMarkdown>{`\`\`\`\n${currentResult.codeExample}\n\`\`\``}</ReactMarkdown>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-8 pt-2">
                      <div>
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Real-world Examples</h4>
                        <ul className="text-sm text-slate-600 space-y-2">
                          {currentResult.examples.map((ex, i) => (
                            <li key={i} className="flex items-start gap-3">
                              <div className="mt-1.5 w-1.5 h-1.5 bg-purple-400 rounded-full flex-shrink-0" />
                              {ex}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Synonyms</h4>
                        <p className="text-sm text-slate-600 italic">
                          {currentResult.synonyms.join(', ') || 'No common synonyms listed.'}
                        </p>
                        
                        {currentResult.references && currentResult.references.length > 0 && (
                          <div className="mt-6">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Sources</h4>
                            <div className="flex flex-col gap-2">
                              {currentResult.references.map((ref, idx) => (
                                <a 
                                  key={idx}
                                  href={ref} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-[11px] text-purple-600 hover:underline flex items-center gap-1 font-bold"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  {ref.includes('wikipedia.org') ? 'Wikipedia Reference' : 'Academic Source'}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Result Right Sidebar */}
                <div className="lg:col-span-4 space-y-8">
                  {/* Image Card */}
                  <div className="bg-white rounded-3xl p-1.5 border border-white shadow-lg relative h-64 overflow-hidden group">
                    <div className="w-full h-full bg-gradient-to-br from-indigo-100 to-purple-100 rounded-[22px] flex items-center justify-center relative overflow-hidden">
                      {currentResult.imageUrl ? (
                        <img 
                          src={currentResult.imageUrl} 
                          alt={currentResult.word} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-all duration-700"
                        />
                      ) : (
                        <>
                          <div className="absolute w-24 h-24 bg-white/40 rounded-full blur-xl"></div>
                          <div className="absolute border-2 border-indigo-400/30 w-40 h-40 rounded-full flex items-center justify-center">
                            <div className="border-2 border-indigo-500/50 w-24 h-24 rounded-full flex items-center justify-center">
                              <div className="w-12 h-12 bg-indigo-600 rounded-full shadow-lg"></div>
                            </div>
                          </div>
                        </>
                      )}
                      <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full border border-indigo-100 shadow-sm">
                        <p className="text-[10px] font-bold text-slate-600">Visual Diagram • <span className="text-indigo-500">Educational Index</span></p>
                      </div>
                    </div>
                  </div>

                  {/* Related Concepts */}
                  <div className="glass-card rounded-3xl p-6">
                    <h3 className="text-lg font-bold text-slate-900 mb-4">Related Concepts</h3>
                    <div className="space-y-2">
                      {currentResult.relatedConcepts.map(concept => (
                        <button 
                          key={concept} 
                          onClick={() => handleSearch(undefined, concept)}
                          className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white transition-colors cursor-pointer border border-transparent hover:border-purple-100 text-left"
                        >
                          <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center text-purple-600 font-bold text-[10px]">
                            {concept.substring(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-800 leading-none">{concept}</p>
                            <p className="text-[11px] text-slate-500 mt-1">Explore definitions</p>
                          </div>
                        </button>
                      ))}
                    </div>
                    <button className="w-full mt-4 py-2 border-2 border-dashed border-slate-200 rounded-xl text-xs font-bold text-slate-400 hover:border-purple-300 hover:text-purple-500 transition-colors">
                      View More Connections
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto w-full px-4 md:px-10 py-6 flex flex-col md:flex-row justify-between items-center bg-white/20 z-10 border-t border-white/40 mt-auto">
        <p className="text-xs text-slate-500 font-medium">© 2026 LexiCode. Academic Engine Powered by Verified Technical Resources.</p>
        <div className="flex gap-6 text-xs font-bold text-slate-400 mt-4 md:mt-0">
          <span>Terms</span>
          <span>Privacy</span>
          <span className="text-purple-500">Status: Stable</span>
        </div>
      </footer>
    </div>
  );
}
