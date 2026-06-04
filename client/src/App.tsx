import { useState } from 'react';
import axios from 'axios';
import { Upload, Send, Bot, User } from 'lucide-react';

const API_URL = 'http://localhost:8000';

interface Message {
  text: string;
  isBot: boolean;
  sources?: number[];
}

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleUpload = async () => {
    if (!file) return alert("Please select a PDF first.");
    setIsUploading(true);
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`${API_URL}/upload`, formData);
      alert("Document indexed successfully! You can now ask questions.");
    } catch (error) {
      alert("Error uploading document.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    const newMsg: Message = { text: question, isBot: false };
    setMessages(prev => [...prev, newMsg]);
    setQuestion('');
    setIsLoading(true);

    try {
      const res = await axios.post(`${API_URL}/chat`, { question: newMsg.text });
      setMessages(prev => [...prev, { 
        text: res.data.answer, 
        isBot: true, 
        sources: res.data.sources 
      }]);
    } catch (error) {
      setMessages(prev => [...prev, { text: "Error: Have you uploaded a PDF yet?", isBot: true }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 flex flex-col h-screen">
      {/* Header & Upload Section */}
      <div className="bg-white p-6 rounded-lg shadow-sm border mb-4 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Ace Enterprise RAG</h1>
          <p className="text-sm text-gray-500">Upload a PDF and chat with your data.</p>
        </div>
        <div className="flex gap-2 items-center">
          <input 
            type="file" 
            accept=".pdf" 
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-sm"
          />
          <button 
            onClick={handleUpload} 
            disabled={isUploading}
            className="bg-blue-600 text-white px-4 py-2 rounded-md flex items-center gap-2 hover:bg-blue-700 disabled:bg-gray-400"
          >
            <Upload size={16} /> {isUploading ? 'Indexing...' : 'Upload & Index'}
          </button>
        </div>
      </div>

      {/* Chat History */}
      <div className="flex-1 bg-white rounded-lg shadow-sm border p-4 overflow-y-auto mb-4 flex flex-col gap-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-10">Upload a PDF and ask a question to start.</div>
        )}
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex gap-3 ${msg.isBot ? '' : 'flex-row-reverse'}`}>
            <div className={`p-2 rounded-full h-10 w-10 flex items-center justify-center ${msg.isBot ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600'}`}>
              {msg.isBot ? <Bot size={20} /> : <User size={20} />}
            </div>
            <div className={`p-4 rounded-lg max-w-[75%] ${msg.isBot ? 'bg-blue-50 border border-blue-100' : 'bg-gray-100'}`}>
              <p className="text-gray-800">{msg.text}</p>
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-2 text-xs text-blue-600 font-semibold">
                  Source Pages: {msg.sources.join(", ")}
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && <div className="text-gray-400 text-sm ml-12">AI is thinking...</div>}
      </div>

      {/* Input Form */}
      <form onSubmit={handleAsk} className="flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question about the document..."
          className="flex-1 p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button 
          type="submit" 
          disabled={isLoading}
          className="bg-blue-600 text-white px-6 py-3 rounded-lg flex items-center gap-2 hover:bg-blue-700 disabled:bg-gray-400"
        >
          <Send size={18} /> Send
        </button>
      </form>
    </div>
  );
}

export default App;