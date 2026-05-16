import { useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, 
  Sparkles, 
  Search, 
  Copy, 
  Check, 
  Loader2, 
  AlertCircle,
  HelpCircle,
  ChevronRight,
  RefreshCw,
  Dog,
  ShieldCheck,
  Send,
  ArrowRight
} from 'lucide-react';
import { analyzeTicket, generateReplies } from './services/geminiService';
import { zendesk } from './services/zendeskService';
import { TicketAnalysis, SuggestedReply } from './types';
import Markdown from 'react-markdown';

export default function App() {
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [analysis, setAnalysis] = useState<TicketAnalysis | null>(null);
  const [replies, setReplies] = useState<SuggestedReply[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isZendeskMode, setIsZendeskMode] = useState(false);
  const [ticketId, setTicketId] = useState('');
  const [isFetchingTicket, setIsFetchingTicket] = useState(false);
  const [currentChannel, setCurrentChannel] = useState<string | null>(null);
  
  const lastProcessedComment = useRef<string>('');

  const handleFetchTicket = async () => {
    if (!ticketId.trim()) return;
    setIsFetchingTicket(true);
    setCurrentChannel('email');
    setError(null);
    try {
      const response = await fetch(`/api/zendesk/ticket/${ticketId}`);
      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error + (data.details ? ': ' + JSON.stringify(data.details) : ''));
      }

      // Construct full conversation history
      const comments = data.comments || [];
      // Zendesk returns comments in desc order (latest first) due to the API param
      // We want to reconstruct the sequence for the AI
      const fullHistory = comments
        .filter((c: any) => c.public === true)
        .reverse()
        .map((c: any) => {
          const role = c.author_id === data.ticket?.requester_id ? '客戶' : '客服';
          return `[${role}] ${c.plain_body || c.body}`;
        })
        .join('\n\n---\n\n');
      
      if (fullHistory.trim()) {
        setContent(fullHistory);
        handleProcess(fullHistory);
      } else {
        setError('找不到可分析的工單內容。');
      }
    } catch (err: any) {
      console.error(err);
      setError('讀取工單失敗，請確認 Ticket ID 是否正確，或後台 API Token 已設定。');
    } finally {
      setIsFetchingTicket(false);
    }
  };

  const handleProcess = useCallback(async (inputContent?: string) => {
    const textToProcess = inputContent !== undefined ? inputContent : content;
    if (!textToProcess.trim() || textToProcess === lastProcessedComment.current) return;
    
    lastProcessedComment.current = textToProcess;
    setIsLoading(true);
    setError(null);
    try {
      const ticketAnalysis = await analyzeTicket(textToProcess);
      setAnalysis(ticketAnalysis);
      const isChat = currentChannel === 'chat' || currentChannel === 'chat_transcript' || currentChannel === 'native_messaging';
      const suggestedReplies = await generateReplies(textToProcess, ticketAnalysis, isChat ? 'chat' : 'email');
      setReplies(suggestedReplies);
    } catch (err: any) {
      console.error(err);
      setError('處理時發生錯誤，請稍後再試。');
    } finally {
      setIsLoading(false);
    }
  }, [content]);

  // Handle manual paste auto-process
  useEffect(() => {
    if (!isZendeskMode && content.length > 50 && content !== lastProcessedComment.current) {
      const timer = setTimeout(() => handleProcess(content), 800);
      return () => clearTimeout(timer);
    }
  }, [content, isZendeskMode, handleProcess]);

  // Zendesk Integration
  useEffect(() => {
    if (zendesk.isAvailable()) {
      setIsZendeskMode(true);
      
      const initZendeskHeight = async () => {
        // Ensure the app looks good in Zendesk frame
        zendesk.resize('800px');
      };
      
      const fetchInitialData = async () => {
        const comment = await zendesk.getLatestComment();
        if (comment) {
          setContent(comment);
          handleProcess(comment);
        }
      };

      initZendeskHeight();
      fetchInitialData();

      // Get channel to decide polling strategy
      let pollingInterval: NodeJS.Timeout | null = null;
      
      const setupPolling = async () => {
        const channel = await zendesk.getChannel();
        setCurrentChannel(channel);
        // Only poll for real-time channels like chat
        if (channel === 'chat' || channel === 'chat_transcript' || channel === 'native_messaging') {
          pollingInterval = setInterval(async () => {
            const comment = await zendesk.getLatestComment();
            if (comment && comment !== lastProcessedComment.current) {
              setContent(comment);
              handleProcess(comment);
            }
          }, 3000);
        }
      };

      setupPolling();

      return () => {
        if (pollingInterval) clearInterval(pollingInterval);
      };
    }
  }, [handleProcess]);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    if (isZendeskMode) {
      zendesk.setComment(text);
    }
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'positive': return 'text-green-600 bg-green-50 px-2 py-0.5 rounded-full text-xs font-medium border border-green-200';
      case 'frustrated': return 'text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full text-xs font-medium border border-orange-200';
      case 'angry': return 'text-red-600 bg-red-50 px-2 py-0.5 rounded-full text-xs font-medium border border-red-200';
      default: return 'text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full text-xs font-medium border border-blue-200';
    }
  };

  const [showGuide, setShowGuide] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg furbo-gradient flex items-center justify-center text-white shadow-md">
              <Dog size={18} />
            </div>
            <h1 className="font-display font-bold text-base tracking-tight">Support <span className="text-furbo-orange">Copilot</span></h1>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setShowGuide(true)}
              className="p-2 text-slate-400 hover:text-furbo-orange transition-colors"
              title="安裝指南"
            >
              <HelpCircle size={20} />
            </button>
            {isZendeskMode ? (
              <div className="flex flex-col items-end">
                {(currentChannel === 'chat' || currentChannel === 'chat_transcript' || currentChannel === 'native_messaging') ? (
                  <div className="flex items-center gap-1.5 text-[10px] bg-green-50 text-green-600 px-2 py-1 rounded-full border border-green-100 font-bold uppercase tracking-wider">
                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                    <span>Live Chat</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded-full border border-slate-200 font-bold uppercase tracking-wider">
                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full" />
                    <span>Ticket</span>
                  </div>
                )}
                <span className="text-[8px] text-slate-400 font-medium tracking-tight mt-0.5">Zendesk Connected</span>
              </div>
            ) : (
              <div className="flex flex-col items-end">
                <div className="flex items-center gap-1.5 text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded-full border border-slate-200 font-bold uppercase tracking-wider">
                  <div className="w-1.5 h-1.5 bg-slate-400 rounded-full" />
                  <span>Manual</span>
                </div>
                <span className="text-[8px] text-slate-400 font-medium tracking-tight mt-0.5">Stand-alone Mode</span>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="pt-20 pb-12 px-4 max-w-4xl mx-auto flex flex-col gap-6">
        
        {/* Input Section */}
        <section className={`transition-all duration-500 overflow-hidden ${analysis && isZendeskMode ? 'h-0 opacity-0' : 'h-auto opacity-100'}`}>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare size={16} className="text-furbo-orange" />
                <h2 className="text-sm font-bold text-slate-700">即時監控內容</h2>
              </div>
              {isZendeskMode && <span className="text-[10px] text-slate-400 font-bold uppercase animate-pulse">正在讀取 Zendesk...</span>}
            </div>
            
            {!isZendeskMode && (
              <div className="p-4 bg-slate-50 border-b border-slate-100 flex gap-2">
                <input 
                  type="text"
                  placeholder="輸入工單 ID (例: 12345)"
                  value={ticketId}
                  onChange={(e) => setTicketId(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-furbo-orange outline-none transition-all font-mono"
                  onKeyDown={(e) => e.key === 'Enter' && handleFetchTicket()}
                />
                <button
                  onClick={handleFetchTicket}
                  disabled={isFetchingTicket || !ticketId.trim()}
                  className="bg-furbo-orange text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-orange-600 disabled:opacity-50 flex items-center gap-2"
                >
                  {isFetchingTicket ? <Loader2 className="animate-spin" size={14} /> : <Search size={14} />}
                  <span>抓取內容</span>
                </button>
              </div>
            )}

            <textarea 
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Zendesk 內容將自動載入..."
              className="w-full h-32 p-4 text-xs outline-none resize-none text-slate-600 bg-slate-50/30"
            />
            <div className="p-3 border-t border-slate-100 bg-white flex justify-end">
              <button
                onClick={() => handleProcess(content)}
                disabled={isLoading || !content.trim()}
                className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-800 disabled:opacity-50 transition-all"
              >
                {isLoading ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} className="text-furbo-yellow" />}
                <span>手動分析</span>
              </button>
            </div>
          </div>
        </section>

        {/* Results Section */}
        <section className="flex flex-col gap-6">
          <AnimatePresence mode="wait">
            {!analysis && !isLoading ? (
              <motion.div 
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-12 flex flex-col items-center justify-center text-center opacity-50"
              >
                <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                  <Search size={32} className="text-slate-300" />
                </div>
                <p className="text-sm font-medium text-slate-400">尚未讀取到內容，請稍候...</p>
              </motion.div>
            ) : isLoading ? (
              <motion.div 
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-12 flex flex-col items-center justify-center text-center"
              >
                 <motion.div 
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                    className="w-12 h-12 border-4 border-slate-100 border-t-furbo-orange rounded-full mb-4"
                  />
                 <p className="text-sm font-bold text-slate-800">AI 正在處理...</p>
                 <p className="text-xs text-slate-400">3秒內讀取最新回覆</p>
              </motion.div>
            ) : (
              <motion.div 
                key="results"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Summary Box */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                  <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                       <Dog size={16} className="text-furbo-yellow" />
                       <span className="text-xs font-bold tracking-tight">內容摘要與情緒</span>
                    </div>
                    <span className={getSentimentColor(analysis!.sentiment)}>
                      {analysis!.sentiment === 'positive' ? '正面' : 
                       analysis!.sentiment === 'neutral' ? '中立' : 
                       analysis!.sentiment === 'frustrated' ? '困惑/沮喪' : '生氣'}
                    </span>
                  </div>
                  <div className="p-4 space-y-4">
                    <p className="text-[15px] text-slate-600 font-medium leading-relaxed bg-slate-50 p-3 rounded-xl">
                      {analysis!.summary}
                    </p>
                    
                    <div className="space-y-3">
                      <div className="flex items-start gap-2">
                        <AlertCircle size={16} className="text-furbo-orange mt-0.5 shrink-0" />
                        <div className="flex-1">
                          <h4 className="text-[12px] font-bold text-slate-400 uppercase mb-2">缺失資訊 (補件提醒)</h4>
                          <div className="flex flex-wrap gap-2">
                            {analysis!.missingInfo.map((info, i) => (
                              <span key={i} className="text-[15px] font-bold bg-orange-100 text-orange-700 px-3 py-1 rounded-lg border border-orange-200">
                                {info}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Response Options */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest px-1">回覆建議</h3>
                  {replies.map((reply, index) => (
                    <motion.div 
                      key={reply.tone}
                      initial={{ x: -10, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ delay: index * 0.1 }}
                      className="bg-white rounded-xl border border-slate-200 p-4 hover:border-furbo-orange transition-all relative group"
                    >
                      <div className="flex items-center justify-between mb-3 border-b border-slate-50 pb-2">
                        <span className="text-[10px] font-black uppercase tracking-tighter text-slate-400">
                          {reply.tone === 'professional' ? '👑 專業' : 
                           reply.tone === 'empathetic' ? '💕 同理' : '⚡ 簡潔'}
                        </span>
                        <button 
                          onClick={() => copyToClipboard(reply.content, reply.tone)}
                          className="flex items-center gap-1.5 bg-slate-50 hover:bg-furbo-orange hover:text-white px-2 py-1 rounded-md text-[10px] font-bold transition-all text-slate-600"
                        >
                          {copiedId === reply.tone ? (
                            <><Check size={12} /> 已使用</>
                          ) : (
                            <><ArrowRight size={12} /> {isZendeskMode ? '應用回覆' : '複製'}</>
                          )}
                        </button>
                      </div>
                      <div className="markdown-body text-[15px] text-slate-600 leading-relaxed transition-all">
                        <Markdown>{reply.content}</Markdown>
                      </div>
                    </motion.div>
                  ))}
                </div>

                {isZendeskMode && (
                  <button 
                    onClick={() => {
                      setAnalysis(null);
                      lastProcessedComment.current = '';
                    }}
                    className="w-full py-3 text-[10px] font-bold text-slate-400 uppercase hover:text-slate-600 transition-all flex items-center justify-center gap-2"
                  >
                    <RefreshCw size={12} /> 重新讀取當前畫面
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      {/* Guide Modal */}
      <AnimatePresence>
        {showGuide && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowGuide(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[80vh] overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <h3 className="font-display font-bold text-xl text-slate-800">Zendesk 安裝指南</h3>
                <button 
                  onClick={() => setShowGuide(false)}
                  className="w-10 h-10 rounded-full hover:bg-slate-200 flex items-center justify-center transition-colors"
                >
                  <ArrowRight className="rotate-180" size={20} />
                </button>
              </div>
              <div className="p-8 overflow-y-auto space-y-6 text-slate-600 leading-relaxed">
                <div className="space-y-3">
                  <h4 className="font-bold text-slate-900 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-furbo-orange text-white text-xs flex items-center justify-center italic font-serif">1</span>
                    準備檔案夾結構
                  </h4>
                  <p className="text-sm">請建立一個資料夾，內部包含 <code>manifest.json</code> 檔案，以及一個名為 <code>translations</code> 的子資料夾，裡面放入一個 <code>en.json</code> 檔案（內容請見 ZENDESK_GUIDE.md）。</p>
                </div>
                
                <div className="space-y-3">
                  <h4 className="font-bold text-slate-900 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-furbo-orange text-white text-xs flex items-center justify-center italic font-serif">2</span>
                    點對點壓縮 (關鍵)
                  </h4>
                  <p className="text-sm">進入資料夾，<b>同時選取</b> manifest.json 與 translations 資料夾後點擊右鍵壓縮。不可直接壓縮父資料夾。</p>
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-6">
                  <h4 className="font-bold text-slate-900 flex items-center gap-2 uppercase tracking-widest text-xs">
                    <RefreshCw size={14} className="text-furbo-orange" />
                    如何修改 AI 邏輯?
                  </h4>
                  <p className="text-sm">您可以前往專案中的 <code>/src/services/geminiService.ts</code> 檔案修改 <b>SYSTEM_PROMPT</b>。那裡可以讓您加入更多 Furbo 專屬的客服知識與產品規定。</p>
                </div>
              </div>
              <div className="p-6 border-t border-slate-100 flex justify-center">
                <button 
                  onClick={() => setShowGuide(false)}
                  className="bg-slate-900 text-white px-8 py-3 rounded-2xl font-bold hover:bg-slate-800 transition-all"
                >
                  我懂了
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
