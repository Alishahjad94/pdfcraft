"use client";
import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Loader2, Download, ArrowLeft, Plus, Type, Save, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import api from "@/lib/api";
import Link from "next/link";

// ── PDF.js Setup ──
let pdfjs = null;
if (typeof window !== "undefined") {
  pdfjs = require("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
}

function EditorContent() {
  const searchParams = useSearchParams();
  const fileId = searchParams.get("fileId");

  // State
  const [pdfDoc, setPdfDoc] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1.5);
  const [textItems, setTextItems] = useState([]); // extracted text from all pages
  const [editedItems, setEditedItems] = useState({}); // { itemKey: newText }
  const [newTexts, setNewTexts] = useState([]); // user-added text boxes
  const [activeItem, setActiveItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedUrl, setSavedUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [addingText, setAddingText] = useState(false);

  const canvasRef = useRef(null);
  const overlayRef = useRef(null);

  // ── Load PDF ──
  useEffect(() => {
    if (!fileId || !pdfjs) return;
    const loadPdf = async () => {
      try {
        const token = localStorage.getItem("token");
        const url = `/api/files/${fileId}/download`;
        const loadingTask = pdfjs.getDocument({
          url,
          httpHeaders: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const pdf = await loadingTask.promise;
        setPdfDoc(pdf);
        setTotalPages(pdf.numPages);

        // Extract text from all pages
        const allItems = [];
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          content.items.forEach((item, idx) => {
            if (item.str && item.str.trim()) {
              allItems.push({
                key: `p${p}_i${idx}`,
                page: p,
                str: item.str,
                transform: item.transform,
                width: item.width,
                height: item.height,
                fontName: item.fontName,
              });
            }
          });
        }
        setTextItems(allItems);
        setLoading(false);
      } catch (err) {
        console.error("Failed to load PDF:", err);
        setLoading(false);
      }
    };
    loadPdf();
  }, [fileId]);

  // ── Render current page on canvas ──
  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current) return;
    const page = await pdfDoc.getPage(currentPage);
    const viewport = page.getViewport({ scale });
    const canvas = canvasRef.current;
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport }).promise;
  }, [pdfDoc, currentPage, scale]);

  useEffect(() => {
    renderPage();
  }, [renderPage]);

  // ── Get page viewport for positioning ──
  const getViewport = useCallback(async () => {
    if (!pdfDoc) return null;
    const page = await pdfDoc.getPage(currentPage);
    return page.getViewport({ scale });
  }, [pdfDoc, currentPage, scale]);

  // ── Text position conversion (PDF coords → screen coords) ──
  const getItemStyle = (item) => {
    if (!canvasRef.current) return {};
    const canvas = canvasRef.current;
    const [a, b, c, d, tx, ty] = item.transform;
    const fontSize = Math.sqrt(a * a + b * b);
    const x = tx * scale;
    const y = canvas.height - ty * scale;
    return {
      position: "absolute",
      left: `${x}px`,
      top: `${y - fontSize * scale}px`,
      fontSize: `${fontSize * scale}px`,
      lineHeight: `${fontSize * scale * 1.1}px`,
      transformOrigin: "top left",
      minWidth: `${Math.max(item.width * scale, 20)}px`,
      whiteSpace: "pre",
      background: "transparent",
      border: "none",
      outline: "none",
      color: "transparent",
      caretColor: "#a78bfa",
      padding: "0 1px",
    };
  };

  // ── Handle text edit ──
  const handleTextChange = (key, newText) => {
    setEditedItems((prev) => ({ ...prev, [key]: newText }));
  };

  // ── Handle click on canvas to add new text ──
  const handleCanvasClick = (e) => {
    if (!addingText) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const newId = `new_${Date.now()}`;
    setNewTexts((prev) => [
      ...prev,
      { id: newId, page: currentPage, x, y, text: "New Text", fontSize: 16 },
    ]);
    setAddingText(false);
    setActiveItem(newId);
  };

  // ── Delete a new text box ──
  const deleteNewText = (id) => {
    setNewTexts((prev) => prev.filter((t) => t.id !== id));
    setActiveItem(null);
  };

  // ── Save edits ──
  const handleSave = async () => {
    setSaving(true);
    try {
      // Build edits array for the backend
      const edits = [];

      // Edited existing text items → white-out original + draw new text
      for (const item of textItems) {
        const newText = editedItems[item.key];
        if (newText !== undefined && newText !== item.str) {
          const [a, b, c, d, tx, ty] = item.transform;
          const fontSize = Math.sqrt(a * a + b * b);
          edits.push({
            type: "replace",
            page: item.page,
            x: tx,
            y: ty - fontSize * 0.2,
            width: item.width + 5,
            height: fontSize * 1.3,
            originalText: item.str,
            newText: newText,
            fontSize: fontSize,
          });
        }
      }

      // New text boxes
      for (const nt of newTexts) {
        edits.push({
          type: "add",
          page: nt.page,
          x: nt.x / scale,
          y: (canvasRef.current.height - nt.y) / scale,
          text: nt.text,
          fontSize: nt.fontSize / scale,
        });
      }

      const res = await api.post("/pdf/edit-text", { fileId, edits });
      setSavedUrl(`/api/files/${res.data.file.id}/download`);
    } catch (err) {
      console.error("Save failed:", err);
      alert("Failed to save edits: " + (err.response?.data?.error || err.message));
    } finally {
      setSaving(false);
    }
  };

  // ── Get current text for an item (edited or original) ──
  const getText = (item) =>
    editedItems[item.key] !== undefined ? editedItems[item.key] : item.str;

  // ── No file selected ──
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

  // ── Loading state ──
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
        <p className="text-muted-foreground">Loading PDF editor...</p>
      </div>
    );
  }

  // ── Current page text items ──
  const pageItems = textItems.filter((item) => item.page === currentPage);
  const pageNewTexts = newTexts.filter((nt) => nt.page === currentPage);
  const hasEdits = Object.keys(editedItems).length > 0 || newTexts.length > 0;

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl animate-in fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to files
        </Link>
        <h1 className="text-2xl font-bold flex items-center">
          <Type className="w-6 h-6 mr-3 text-primary" />
          PDF <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-400 ml-2">Text Editor</span>
        </h1>
        <div className="w-32" /> {/* Spacer */}
      </div>

      {savedUrl ? (
        /* ── Success state ── */
        <Card className="border-green-500/20 bg-green-500/5 glass max-w-lg mx-auto">
          <CardContent className="p-8 text-center space-y-4">
            <h3 className="text-xl font-bold text-green-400">PDF Saved Successfully!</h3>
            <p className="text-muted-foreground">Your edits have been applied to the document.</p>
            <div className="flex justify-center space-x-3">
              <Button className="bg-green-600 hover:bg-green-500" asChild>
                <a href={savedUrl} target="_blank" rel="noreferrer">
                  <Download className="w-4 h-4 mr-2" /> Download
                </a>
              </Button>
              <Button variant="outline" onClick={() => { setSavedUrl(null); setEditedItems({}); setNewTexts([]); }}>
                Edit Again
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* ── Editor ── */
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6">
          {/* PDF Canvas + Overlay */}
          <Card className="border-white/10 bg-black/30 glass overflow-hidden">
            {/* Toolbar */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/20">
              <div className="flex items-center space-x-2">
                <Button
                  variant="ghost" size="icon"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="text-sm text-muted-foreground px-2">
                  Page {currentPage} / {totalPages}
                </span>
                <Button
                  variant="ghost" size="icon"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  variant={addingText ? "default" : "secondary"}
                  size="sm"
                  onClick={() => setAddingText(!addingText)}
                  className={addingText ? "animate-pulse" : ""}
                >
                  <Plus className="w-4 h-4 mr-1" /> Add Text
                </Button>
                <select
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                  className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-sm text-white"
                >
                  <option value={1}>100%</option>
                  <option value={1.25}>125%</option>
                  <option value={1.5}>150%</option>
                  <option value={2}>200%</option>
                </select>
              </div>
            </div>

            {/* Canvas container */}
            <div className="overflow-auto max-h-[75vh] p-4 flex justify-center bg-neutral-900/50">
              <div
                className={`relative inline-block shadow-2xl ${addingText ? "cursor-crosshair" : ""}`}
                onClick={handleCanvasClick}
              >
                <canvas ref={canvasRef} className="block" />

                {/* Text overlay layer */}
                <div ref={overlayRef} className="absolute inset-0 pointer-events-none">
                  {pageItems.map((item) => {
                    const style = getItemStyle(item);
                    const isActive = activeItem === item.key;
                    const isEdited = editedItems[item.key] !== undefined;
                    return (
                      <input
                        key={item.key}
                        type="text"
                        value={getText(item)}
                        onChange={(e) => handleTextChange(item.key, e.target.value)}
                        onFocus={() => setActiveItem(item.key)}
                        onBlur={() => setActiveItem(null)}
                        className="pointer-events-auto"
                        style={{
                          ...style,
                          color: isActive ? "#a78bfa" : isEdited ? "#60a5fa" : "transparent",
                          background: isActive
                            ? "rgba(139, 92, 246, 0.08)"
                            : isEdited
                            ? "rgba(96, 165, 250, 0.05)"
                            : "transparent",
                          borderBottom: isActive ? "2px solid #a78bfa" : isEdited ? "1px solid rgba(96, 165, 250, 0.3)" : "none",
                          cursor: "text",
                        }}
                        title={`Original: "${item.str}"`}
                      />
                    );
                  })}

                  {/* New text boxes */}
                  {pageNewTexts.map((nt) => (
                    <div
                      key={nt.id}
                      className="pointer-events-auto absolute group"
                      style={{ left: nt.x, top: nt.y }}
                    >
                      <input
                        type="text"
                        value={nt.text}
                        onChange={(e) =>
                          setNewTexts((prev) =>
                            prev.map((t) =>
                              t.id === nt.id ? { ...t, text: e.target.value } : t
                            )
                          )
                        }
                        onFocus={() => setActiveItem(nt.id)}
                        className="bg-primary/10 border border-primary/40 rounded px-1 text-primary outline-none min-w-[60px]"
                        style={{ fontSize: nt.fontSize }}
                        autoFocus
                      />
                      <button
                        onClick={() => deleteNewText(nt.id)}
                        className="absolute -top-3 -right-3 bg-destructive rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3 text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Instructions */}
            <Card className="border-white/10 bg-black/20 glass">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">How to Edit</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <div className="flex items-start space-x-2">
                  <span className="bg-primary/20 text-primary rounded-full w-5 h-5 flex items-center justify-center text-xs shrink-0 mt-0.5">1</span>
                  <span><strong className="text-white">Click any text</strong> on the PDF to select and edit it inline</span>
                </div>
                <div className="flex items-start space-x-2">
                  <span className="bg-primary/20 text-primary rounded-full w-5 h-5 flex items-center justify-center text-xs shrink-0 mt-0.5">2</span>
                  <span><strong className="text-white">Add Text</strong> button lets you click anywhere to place new text</span>
                </div>
                <div className="flex items-start space-x-2">
                  <span className="bg-primary/20 text-primary rounded-full w-5 h-5 flex items-center justify-center text-xs shrink-0 mt-0.5">3</span>
                  <span>Click <strong className="text-white">Save</strong> to apply all edits and download</span>
                </div>
              </CardContent>
            </Card>

            {/* Edit Stats */}
            <Card className="border-white/10 bg-black/20 glass">
              <CardContent className="p-4 space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Text items on page</span>
                  <span className="text-white font-medium">{pageItems.length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Edits made</span>
                  <span className="text-blue-400 font-medium">{Object.keys(editedItems).length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">New text boxes</span>
                  <span className="text-primary font-medium">{newTexts.length}</span>
                </div>
              </CardContent>
            </Card>

            {/* Save Button */}
            <Button
              onClick={handleSave}
              disabled={saving || !hasEdits}
              className="w-full h-12 text-lg shadow-lg shadow-primary/25"
            >
              {saving ? (
                <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Saving...</>
              ) : (
                <><Save className="w-5 h-5 mr-2" /> Save & Download</>
              )}
            </Button>

            {!hasEdits && (
              <p className="text-xs text-muted-foreground text-center">
                Click on text in the PDF to start editing
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function EditPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center p-24">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }
    >
      <EditorContent />
    </Suspense>
  );
}
