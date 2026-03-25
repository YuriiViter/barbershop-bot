import { Link } from "wouter";
import { Scissors } from "lucide-react";
import { Button } from "../components/ui";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background relative overflow-hidden">
      {/* Background elements */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />
      
      <div className="text-center relative z-10 p-8">
        <div className="w-20 h-20 bg-card border border-white/10 rounded-2xl mx-auto flex items-center justify-center mb-8 shadow-2xl rotate-12 hover:rotate-0 transition-transform duration-500">
          <Scissors className="w-10 h-10 text-primary" />
        </div>
        
        <h1 className="text-9xl font-display font-bold text-white mb-4 tracking-tighter">404</h1>
        <p className="text-xl text-muted-foreground mb-8">Схоже, ми зрізали трохи зайвого.</p>
        
        <Link href="/">
          <Button size="lg" className="rounded-full px-8">
            Повернутися на Дашборд
          </Button>
        </Link>
      </div>
    </div>
  );
}
