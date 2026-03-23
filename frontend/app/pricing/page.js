"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, Sparkles, Zap, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { motion } from "framer-motion";

export default function Pricing() {
  const [loading, setLoading] = useState(false);

  const handleCheckout = async (plan) => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        window.location.href = "/login";
        return;
      }
      
      const res = await api.post("/payments/create-checkout", { plan });
      if (res.data.url) {
        window.location.href = res.data.url;
      } else if (res.data.mock) {
        alert("Stripe not configured yet. In production, you'd be redirected to checkout.");
      }
    } catch (err) {
      console.error(err);
      alert("Checkout failed. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  const plans = [
    {
      name: "Free",
      price: "$0",
      description: "Perfect for casual users who need basic conversions.",
      features: [
        "Up to 5 files per day",
        "Max file size: 10MB",
        "Basic PDF extraction",
        "Standard support",
        "Ads included"
      ],
      buttonText: "Current Plan",
      primary: false
    },
    {
      name: "Pro",
      price: "$9.99",
      period: "/month",
      description: "For professionals needing unlimited power and speed.",
      features: [
        "Unlimited conversions",
        "Max file size: 50MB",
        "Advanced PDF editing",
        "Priority 24/7 support",
        "Ad-free experience",
        "Early access to new features"
      ],
      buttonText: "Upgrade to Pro",
      primary: true,
      priceId: "price_PRO_STRIPE_ID_MOCK"
    }
  ];

  return (
    <div className="container mx-auto px-4 py-24 max-w-6xl">
      <div className="text-center mb-16">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4">
            Simple, <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-400">transparent pricing</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Choose the perfect plan for your needs. Upgrade anytime to unlock the full potential of PDFcraft.
          </p>
        </motion.div>
      </div>

      <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
        {plans.map((plan, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: i * 0.1 }}
            className={`relative ${plan.primary ? 'md:-mt-8 md:mb-8' : ''}`}
          >
            {plan.primary && (
              <div className="absolute -top-4 left-0 right-0 flex justify-center z-10">
                <span className="bg-primary text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider flex items-center shadow-lg shadow-primary/30">
                  <Sparkles className="w-3 h-3 mr-1" /> Most Popular
                </span>
              </div>
            )}
            
            <Card className={`h-full flex flex-col border-white/10 glass transition-all duration-300 ${
              plan.primary 
                ? 'bg-primary/5 border-primary/30 shadow-[0_0_50px_-12px_rgba(139,92,246,0.3)] hover:shadow-[0_0_50px_-5px_rgba(139,92,246,0.4)] relative overflow-hidden' 
                : 'bg-black/20 hover:border-white/20'
            }`}>
              {plan.primary && (
                <div className="absolute top-0 right-0 p-32 bg-primary/20 blur-[100px] pointer-events-none rounded-full" />
              )}
              
              <CardHeader className="text-center pb-8 pt-8 relative z-10">
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <div className="mt-4 flex items-baseline justify-center text-5xl font-extrabold">
                  {plan.price}
                  {plan.period && <span className="text-xl text-muted-foreground font-medium ml-1">{plan.period}</span>}
                </div>
                <CardDescription className="mt-4 text-base">{plan.description}</CardDescription>
              </CardHeader>
              
              <CardContent className="flex-1 relative z-10">
                <ul className="space-y-4">
                  {plan.features.map((feature, j) => (
                    <li key={j} className="flex items-center text-sm">
                      <div className={`mr-3 rounded-full p-1 ${plan.primary ? 'bg-primary/20 text-primary' : 'bg-white/10 text-white/70'}`}>
                        <Check className="h-4 w-4" />
                      </div>
                      <span className={plan.primary ? 'text-white' : 'text-muted-foreground'}>{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              
              <CardFooter className="pt-8 relative z-10 hidden sm:flex">
                <Button 
                  onClick={() => plan.primary && handleCheckout('pro')}
                  disabled={loading && plan.primary}
                  variant={plan.primary ? "default" : "outline"} 
                  className={`w-full h-12 text-md ${
                    plan.primary 
                      ? 'shadow-lg shadow-primary/25 hover:shadow-primary/40' 
                      : 'border-white/10 text-muted-foreground hover:text-white'
                  }`}
                >
                  {loading && plan.primary ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : null}
                  {!loading && plan.primary ? <Zap className="mr-2 h-4 w-4" /> : null}
                  {plan.buttonText}
                </Button>
              </CardFooter>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
