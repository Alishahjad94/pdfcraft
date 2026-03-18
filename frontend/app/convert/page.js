"use client";
import React, { useState, useRef, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UploadCloud, RefreshCw, FileImage, FileText, ArrowRight, Download, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import api from "@/lib/api";
import AdBanner from "@/components/AdBanner";

const FORMATS = {
  image: ["png", "jpg", "jpeg", "webp"],
  document: ["pdf"]
};

function ConvertContent() {
  const searchParams = useSearchParams();
  const fileIdQuery = searchParams.get("fileId");
  
  const [file, setFile] = useState(null);
  const [targetFormat, setTargetFormat] = useState("pdf");
  const [converting, setConverting] = useState(false);
  const [resultUrl, setResultUrl] = useState(null);
  
  const fileInputRef = useRef(null);

  // If a file was passed via query params (from the dashboard)
  useEffect(() => {
    if (fileIdQuery) {
      // For now we mock it as a server file, ideally fetch file details
      setFile({ name: `Selected File (ID: ${fileIdQuery})`, isServerFile: true, id: fileIdQuery });
    }
  }, [fileIdQuery]);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setResultUrl(null);
    }
  };

  const handleConvert = async () => {
    if (!file) return;
    setConverting(true);
    setResultUrl(null);
    
    try {
      let fileId = file.id;
      
      // If the file is not from the server yet, upload it first
      if (!file.isServerFile) {
        const formData = new FormData();
        formData.append("file", file);
        const uploadRes = await api.post("/files/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" }
        });
        fileId = uploadRes.data.id;
      }

      // Proceed to convert by-id
      const res = await api.post("/convert/by-id", { fileId, format: targetFormat });
      setResultUrl(res.data.url || res.data.downloadUrl || `/api/files/${res.data.file.id}/download`);
      
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || "Conversion failed");
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-16 max-w-5xl animate-in fade-in duration-500">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
          Universal <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-primary">File Converter</span>
        </h1>
        <p className="text-xl text-muted-foreground">
          Convert your images to PDF, compress them, or extract text instantly.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Step 1: Upload */}
        <Card className="md:col-span-2 border-white/10 bg-black/20 glass shadow-2xl relative overflow-hidden">
          {/* Abstract glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-[80px] pointer-events-none" />
          
          <CardHeader>
            <CardTitle className="flex items-center text-xl">
              <span className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/20 text-primary mr-3 text-sm border border-primary/30">1</span>
              Select File
            </CardTitle>
            <CardDescription>Upload a file or choose one from your dashboard</CardDescription>
          </CardHeader>
          <CardContent>
            {!file ? (
              <div 
                className="border-2 border-dashed border-white/20 rounded-xl p-12 text-center hover:bg-white/5 hover:border-primary/50 transition-all cursor-pointer group"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                  <UploadCloud className="w-8 h-8 text-primary" />
                </div>
                <h3 className="font-medium text-lg mb-1">Click to upload or drag & drop</h3>
                <p className="text-sm text-muted-foreground">PNG, JPG, PDF up to 50MB</p>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
              </div>
            ) : (
              <motion.div initial={{opacity:0, scale:0.95}} animate={{opacity:1, scale:1}} className="bg-white/5 border border-white/10 rounded-xl p-6 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center space-x-4">
                  <div className="p-3 bg-primary/20 rounded-lg text-primary">
                    {file.name.endsWith('.pdf') ? <FileText className="w-8 h-8" /> : <FileImage className="w-8 h-8" />}
                  </div>
                  <div>
                    <h4 className="font-medium text-white truncate max-w-xs">{file.name}</h4>
                    <p className="text-xs text-muted-foreground">{file.size ? (file.size/1024/1024).toFixed(2) + " MB" : "Selected"} • Ready</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => setFile(null)} className="border-white/10 hover:bg-destructive/20 hover:text-destructive">
                  Change File
                </Button>
              </motion.div>
            )}
          </CardContent>
        </Card>

        {/* Step 2 & 3: Format & Convert */}
        <div className="space-y-8">
          <Card className="border-white/10 bg-black/20 glass shadow-2xl">
            <CardHeader>
              <CardTitle className="flex items-center text-xl">
                <span className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-500/20 text-blue-400 mr-3 text-sm border border-blue-500/30">2</span>
                Choose Format
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                {["pdf", "png", "webp", "jpg"].map(format => (
                  <button
                    key={format}
                    onClick={() => setTargetFormat(format)}
                    className={`px-4 py-3 rounded-lg border transition-all uppercase font-medium text-sm flex items-center justify-center space-x-2 ${
                      targetFormat === format 
                        ? "border-primary bg-primary/20 text-white shadow-[0_0_15px_rgba(139,92,246,0.3)]" 
                        : "border-white/10 bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {format === 'pdf' ? <FileText className="w-4 h-4 mr-1" /> : <FileImage className="w-4 h-4 mr-1" />}
                    {format}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className={`border-white/10 glass shadow-2xl transition-all ${!file ? 'opacity-50 grayscale' : 'bg-primary/5 border-primary/20'}`}>
            <CardContent className="p-6">
              <Button 
                size="lg" 
                className="w-full h-14 text-lg font-bold rounded-xl shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all overflow-hidden relative group"
                disabled={!file || converting}
                onClick={handleConvert}
              >
                <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-shimmer" />
                {converting ? (
                  <><Loader2 className="mr-2 h-6 w-6 animate-spin" /> Processing...</>
                ) : (
                  <><RefreshCw className="mr-2 h-5 w-5" /> Convert Now</>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Result Section */}
      <AnimatePresence>
        {resultUrl && (
          <motion.div 
            initial={{ opacity: 0, height: 0, y: 20 }} 
            animate={{ opacity: 1, height: "auto", y: 0 }} 
            className="mt-12"
          >
            <Card className="border-green-500/30 bg-green-500/5 glass overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-400 to-emerald-500" />
              <CardContent className="p-8 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center space-x-4">
                  <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center border border-green-500/30 text-green-400">
                    <ArrowRight className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-white mb-1">Conversion Complete!</h3>
                    <p className="text-green-400/80">Your file is ready to download.</p>
                  </div>
                </div>
                <div className="flex space-x-4 w-full md:w-auto">
                  <Button variant="outline" className="flex-1 md:flex-none h-12 border-white/10 hover:bg-white/10" onClick={() => setResultUrl(null)}>
                    Convert Another
                  </Button>
                  <Button className="flex-1 md:flex-none h-12 bg-green-600 hover:bg-green-500 text-white shadow-lg shadow-green-500/20 px-8" asChild>
                    <a href={resultUrl} target="_blank" rel="noreferrer" download>
                      <Download className="mr-2 h-5 w-5" /> Download
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ad Banner */}
      <div className="mt-12">
        <AdBanner slot="CONVERT_BOTTOM" format="horizontal" className="rounded-xl overflow-hidden" />
      </div>
    </div>
  );
}

export default function ConvertPage() {
  return (
    <Suspense fallback={<div className="container mx-auto px-4 py-16 flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
      <ConvertContent />
    </Suspense>
  );
}
