"use client";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { UploadCloud, File, Trash2, Edit, Replace, Loader2, Download } from "lucide-react";
import api from "@/lib/api";
import { motion } from "framer-motion";
import AdBanner from "@/components/AdBanner";

export default function Dashboard() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const fetchFiles = async () => {
    try {
      // Assuming a GET /api/files endpoint exists to fetch user's files
      const res = await api.get("/files");
      // Fallback to empty array if response format differs
      setFiles(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to fetch files", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const handleFileUpload = async (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append("file", selectedFile);

    setUploading(true);
    try {
      await api.post("/files/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      fetchFiles(); // Refresh list after upload
    } catch (err) {
      console.error("Upload failed", err);
      alert("Upload failed. Limit 50mb.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/files/${id}`);
      fetchFiles();
    } catch (err) {
      console.error("Delete failed", err);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-center border-b border-white/10 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Your Files</h1>
          <p className="text-muted-foreground mt-1">Manage, convert, and edit your documents.</p>
        </div>
        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          onChange={handleFileUpload}
          accept="image/*,application/pdf"
        />
        <Button 
          onClick={() => fileInputRef.current?.click()} 
          disabled={uploading}
          className="h-11 px-6 shadow-lg shadow-primary/20"
        >
          {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UploadCloud className="mr-2 h-4 w-4" />}
          {uploading ? "Uploading..." : "Upload File"}
        </Button>
      </div>

      <div className="grid gap-6 bg-background rounded-xl">
        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : files.length === 0 ? (
          <Card className="border-dashed border-2 border-white/10 bg-transparent flex flex-col items-center justify-center py-24 text-center">
            <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <UploadCloud className="h-10 w-10 text-primary opacity-80" />
            </div>
            <h3 className="text-xl font-semibold mb-2">No files yet</h3>
            <p className="text-muted-foreground max-w-sm mb-6">
              Upload your first PDF or image to start converting and editing.
            </p>
            <Button onClick={() => fileInputRef.current?.click()}>
              Upload Document
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {files.map((file, i) => (
              <motion.div key={file.id || i} initial={{opacity: 0, y: 10}} animate={{opacity: 1, y: 0}} transition={{delay: i * 0.05}}>
                <Card className="group border-white/5 hover:border-primary/50 transition-colors bg-secondary/20">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-base font-medium truncate pr-4">
                      {file.filename || file.name || "Document"}
                    </CardTitle>
                    <File className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-xs text-muted-foreground mb-4">
                      {file.size ? (file.size / 1024 / 1024).toFixed(2) + " MB" : ""} 
                      {file.mimetype ? ` • ${file.mimetype}` : ""}
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button variant="secondary" size="sm" className="w-full bg-white/5 hover:bg-white/10" asChild>
                        <a href={`/edit?fileId=${file.id}`}>
                          <Edit className="h-4 w-4 mr-2" /> Edit
                        </a>
                      </Button>
                      <Button variant="secondary" size="sm" className="w-full bg-white/5 hover:bg-white/10" asChild>
                        <a href={`/convert?fileId=${file.id}`}>
                          <Replace className="h-4 w-4 mr-2" /> Convert
                        </a>
                      </Button>
                      <Button variant="ghost" size="icon" className="hover:text-primary shrink-0 bg-white/5" asChild>
                        <a href={`/api/files/${file.id}/download`} target="_blank" rel="noreferrer">
                          <Download className="h-4 w-4" />
                        </a>
                      </Button>
                      <Button variant="ghost" size="icon" className="hover:text-destructive shrink-0 bg-white/5" onClick={() => handleDelete(file.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Ad Banner */}
      <AdBanner slot="DASHBOARD_BOTTOM" format="horizontal" className="rounded-xl overflow-hidden" />
    </div>
  );
}
