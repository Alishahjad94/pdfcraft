"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { FileDown, Image as ImageIcon, FileText, Zap, Shield, Sparkles } from "lucide-react";
import Link from "next/link";
import AdBanner from "@/components/AdBanner";

export default function Home() {
  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <div className="flex flex-col items-center">
      {/* Hero Section */}
      <section className="relative w-full py-24 md:py-32 overflow-hidden flex flex-col items-center justify-center text-center px-4">
        {/* Abstract Background Elements */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/20 rounded-full blur-[120px] pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="max-w-4xl mx-auto space-y-8 relative z-10"
        >
          <div className="inline-flex items-center space-x-2 glass px-4 py-2 rounded-full text-sm font-medium text-primary mb-4 transform hover:scale-105 transition-transform cursor-default">
            <Sparkles className="w-4 h-4" />
            <span>The Next Generation File Converter</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight text-white drop-shadow-sm">
            Convert & Edit Files with <br className="hidden md:block"/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-purple-400">
              Unmatched Speed
            </span>
          </h1>
          
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Optimize your workflow with our premium suite of tools. Convert PDFs, compress images, and manage documents seamlessly in one place.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center space-y-4 sm:space-y-0 sm:space-x-4 pt-8">
            <Link href="/register">
              <Button size="lg" className="h-14 px-8 text-lg rounded-full shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all">
                Start for free
              </Button>
            </Link>
            <Link href="/convert">
              <Button size="lg" variant="glass" className="h-14 px-8 text-lg rounded-full border-white/10 hover:bg-white/5">
                Try the Converter
              </Button>
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Features Section */}
      <section className="w-full py-24 bg-secondary/30 border-y border-white/5">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Everything you need</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Powerful tools designed to make file management effortless and beautiful.
            </p>
          </div>

          <motion.div 
            variants={container}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto"
          >
            {[
              {
                icon: <FileText className="h-8 w-8 text-blue-400" />,
                title: "PDF Wizardry",
                desc: "Merge, split, and edit PDF documents with absolute precision."
              },
              {
                icon: <ImageIcon className="h-8 w-8 text-pink-400" />,
                title: "Image Conversion",
                desc: "Convert between PNG, JPG, WEBP and more without losing quality."
              },
              {
                icon: <FileDown className="h-8 w-8 text-green-400" />,
                title: "File Compression",
                desc: "Reduce file sizes by up to 80% while retaining visual fidelity."
              },
              {
                icon: <Zap className="h-8 w-8 text-yellow-400" />,
                title: "Lightning Fast",
                desc: "Powered by edge computing for instantaneous conversions."
              },
              {
                icon: <Shield className="h-8 w-8 text-indigo-400" />,
                title: "Bank-Grade Security",
                desc: "All files are encrypted and automatically deleted after 24 hours."
              },
              {
                icon: <Sparkles className="h-8 w-8 text-primary" />,
                title: "Premium UI",
                desc: "A beautiful, distraction-free interface that puts your work first."
              }
            ].map((feature, i) => (
              <motion.div key={i} variants={item}>
                <Card className="h-full border-white/5 hover:border-primary/50 transition-colors bg-background/50 backdrop-blur-sm">
                  <CardContent className="p-6 flex flex-col items-start space-y-4">
                    <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                      {feature.icon}
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg mb-2">{feature.title}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {feature.desc}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Ad Banner between sections */}
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <AdBanner slot="LANDING_TOP" format="horizontal" className="rounded-xl overflow-hidden" />
      </div>

      {/* CTA Section */}
      <section className="w-full py-32 relative overflow-hidden">
        <div className="absolute inset-0 bg-primary/5 pattern-dots pattern-white shadow-[inset_0_0_100px_rgba(9,9,11,1)]" />
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="container relative z-10 mx-auto px-4 text-center max-w-3xl"
        >
          <h2 className="text-4xl font-bold mb-6">Ready to upgrade your workflow?</h2>
          <p className="text-xl text-muted-foreground mb-10">
            Join thousands of professionals who have already made the switch to PDFcraft.
          </p>
          <Link href="/register">
             <Button size="lg" className="h-14 px-10 text-lg rounded-full shadow-[0_0_40px_-10px_rgba(139,92,246,0.5)]">
               Create your free account
             </Button>
          </Link>
        </motion.div>
      </section>

      {/* Bottom Ad Banner */}
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <AdBanner slot="LANDING_BOTTOM" format="horizontal" className="rounded-xl overflow-hidden" />
      </div>
    </div>
  );
}
