"use client";
import React, { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Loader2, Edit3, Download, ArrowLeft } from "lucide-react";
import api from "@/lib/api";
import Link from "next/link";
import { motion } from "framer-motion";
import AdBanner from "@/components/AdBanner";

function EditorContent() {
  const searchParams = useSearchParams();
  const fileId = searchParams.get("fileId");

  const [text, setText] = useState("CONFIDENTIAL");
  const [processing, setProcessing] = useState(false);
  const [editedUrl, setEditedUrl] = useState(null);

  const applyWatermark = async () => {
    if (!fileId) return alert("No file selected to edit!");
    setProcessing(true);
    try {
      const res = await api.post("/pdf/watermark", {
        fileId,
        text,
        opacity: 0.5,
        fontSize: 60,
        rotation: -45
      });
      setEditedUrl(`/api/files/${res.data.file.id}/download`);
    } catch (err) {
      console.error(err);
      alert("Failed to apply edits");
    } finally {
      setProcessing(false);
    }
  };

  if (!fileId) {
    return (
      <div className="text-center py-24">
        <h2 className="text-2xl font-bold mb-4">No file selected</h2>
        <Link href="/dashboard">
          <Button variant="outline">Go to Dashboard</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl animate-in fade-in">
      <Link href="/dashboard" className="inline-flex items-center text-sm text-muted-foreground hover:text-white mb-8 transition-colors">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to files
      </Link>
      
      <div className="text-center mb-12">
        <h1 className="text-4xl font-extrabold tracking-tight mb-4 flex justify-center items-center">
          <Edit3 className="w-10 h-10 mr-4 text-primary" />
          PDF <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-400 ml-2">Editor</span>
        </h1>
        <p className="text-muted-foreground">Add secure watermarks and stamps to your document.</p>
      </div>

      <Card className="border-white/10 bg-black/20 glass shadow-2xl overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-[80px] pointer-events-none" />
        <CardHeader>
          <CardTitle>Watermark & Stamp</CardTitle>
          <CardDescription>Overlays a diagonal timestamp/watermark on all pages.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {!editedUrl ? (
            <div className="space-y-4 max-w-md">
              <div className="space-y-2">
                <label className="text-sm font-medium">Watermark Text</label>
                <Input 
                  value={text} 
                  onChange={(e) => setText(e.target.value)} 
                  placeholder="e.g. DRAFT or CONFIDENTIAL" 
                  className="bg-black/20 border-white/10 focus-visible:ring-primary/50"
                />
              </div>
              <Button 
                onClick={applyWatermark} 
                disabled={processing || !text} 
                className="w-full h-12 shadow-lg shadow-primary/20"
              >
                {processing ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : "Apply changes"}
              </Button>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-6 bg-green-500/10 border border-green-500/20 rounded-xl text-center">
              <h3 className="text-xl font-bold text-green-400 mb-2">Success!</h3>
              <p className="text-muted-foreground mb-6">Your document has been successfully watermarked.</p>
              <Button className="bg-green-600 hover:bg-green-500 text-white" asChild>
                <a href={editedUrl} target="_blank" rel="noreferrer">
                  <Download className="w-4 h-4 mr-2" /> Download Edited PDF
                </a>
              </Button>
              <div className="mt-4">
                 <Button variant="ghost" onClick={() => setEditedUrl(null)}>Edit again</Button>
              </div>
            </motion.div>
          )}
        </CardContent>
      </Card>

      {/* Ad Banner */}
      <div className="mt-10">
        <AdBanner slot="EDITOR_BOTTOM" format="horizontal" className="rounded-xl overflow-hidden" />
      </div>
    </div>
  );
}

export default function EditPage() {
  return (
    <Suspense fallback={<div className="flex justify-center p-24"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}>
      <EditorContent />
    </Suspense>
  );
}
