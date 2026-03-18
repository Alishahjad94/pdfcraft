import Link from "next/link";
import { Layers } from "lucide-react";

export function Footer() {
  return (
    <footer className="w-full border-t border-white/10 glass bg-background/50 py-12">
      <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="col-span-1 md:col-span-1">
          <Link href="/" className="flex items-center space-x-2 mb-4">
            <Layers className="h-6 w-6 text-primary" />
            <span className="font-bold text-xl tracking-tight">PDFcraft</span>
          </Link>
          <p className="text-sm text-muted-foreground">
            The ultimate tool for converting and editing PDFs and images with a premium experience.
          </p>
        </div>
        <div>
          <h3 className="font-medium text-foreground mb-4">Product</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link href="/convert" className="hover:text-primary transition-colors">Converter</Link></li>
            <li><Link href="/pricing" className="hover:text-primary transition-colors">Pricing</Link></li>
            <li><Link href="/api/docs" className="hover:text-primary transition-colors">API</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="font-medium text-foreground mb-4">Company</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link href="/about" className="hover:text-primary transition-colors">About</Link></li>
            <li><Link href="/blog" className="hover:text-primary transition-colors">Blog</Link></li>
            <li><Link href="/contact" className="hover:text-primary transition-colors">Contact</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="font-medium text-foreground mb-4">Legal</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link href="/privacy" className="hover:text-primary transition-colors">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-primary transition-colors">Terms of Service</Link></li>
          </ul>
        </div>
      </div>
      <div className="container mx-auto mt-12 pt-8 border-t border-white/5 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} PDFcraft SaaS. All rights reserved.
      </div>
    </footer>
  );
}
