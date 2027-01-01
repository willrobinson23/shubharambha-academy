import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PublicLayout } from "@/components/PublicLayout";
import { ScrollReveal } from "@/components/ScrollReveal";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GraduationCap, CheckCircle2, Lock, ShieldCheck, BookOpen, Mic, ClipboardCheck, Sparkles, Compass, HeartHandshake, Award, Bot, Phone } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useChatbotData } from "@/hooks/useChatbotData";
import { openShubhuChat } from "@/components/PageCTABanner";

const whatWeProvide = [
  {
    icon: Mic,
    title: "Phonics & Clear English Diction",
    desc: "Special Phonics classes and speaking activities build strong reading fluency, pronunciation, and stage confidence from early grades.",
  },
  {
    icon: ClipboardCheck,
    title: "Modern CAS Assessment",
    desc: "Continuous Assessment System tracks everyday growth through projects, participation, and rubrics—reducing exam stress.",
  },
  {
    icon: BookOpen,
    title: "Labs, Library & Smart Classrooms",
    desc: "Well-equipped Science & Computer labs, rich library resources, and hands-on academic activities beyond textbooks.",
  },
  {
    icon: ShieldCheck,
    title: "Safe School & GPS Bus Transport",
    desc: "CCTV-monitored school environment, caring teachers, hygienic cafeteria, and reliable bus routes across Chitwan.",
  },
];

const whatChildBecomes = [
  {
    icon: Sparkles,
    badge: "Communicator",
    title: "Confident & Articulate",
    desc: "Expresses ideas clearly in English and Nepali through debates, elocution, presentations, and Phonics mastery.",
  },
  {
    icon: Compass,
    badge: "Thinker",
    title: "Curious Problem-Solver",
    desc: "Learns by asking questions, experimenting in labs, and applying concepts to real-life challenges.",
  },
  {
    icon: HeartHandshake,
    badge: "Character",
    title: "Disciplined & Compassionate",
    desc: "Rooted in Nepali culture, respect, teamwork, and responsibility toward family, school, and community.",
  },
  {
    icon: Award,
    badge: "Achiever",
    title: "Future-Ready Scholar",
    desc: "Prepared academically and emotionally for SEE excellence and higher studies with a 95%+ school pass tradition.",
  },
];

const Admission = () => {
  const { toast } = useToast();
  const { settings: chatbotSettings } = useChatbotData(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [form, setForm] = useState({
    student_name: "", parent_name: "", class: "", phone: "", email: "",
  });

  const classes = chatbotSettings.openClasses;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatbotSettings.admissionsOpen) {
      toast({ title: "Admissions are currently closed", variant: "destructive" });
      return;
    }
    if (!form.student_name.trim() || !form.parent_name.trim() || !form.class || !form.phone.trim()) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("admissions").insert([form]);
    setLoading(false);
    if (error) {
      toast({ title: "Submission failed", description: error.message, variant: "destructive" });
    } else {
      setSuccess(true);
    }
  };

  if (success) {
    return (
      <PublicLayout>
        <section className="pt-28 pb-20 min-h-[70vh] flex items-center">
          <div className="container mx-auto px-4 text-center max-w-md">
            <ScrollReveal>
              <CheckCircle2 className="h-20 w-20 text-green-500 mx-auto mb-6" />
              <h1 className="text-3xl font-display font-bold mb-4">Application Submitted!</h1>
              <p className="text-muted-foreground mb-2">
                Thank you for applying to Shubharambha Academy. We have received your admission form.
              </p>
              <p className="text-muted-foreground">
                Our team will contact you within 2-3 business days.
              </p>
              <Button className="mt-8" onClick={() => { setSuccess(false); setForm({ student_name: "", parent_name: "", class: "", phone: "", email: "" }); }}>
                Submit Another Application
              </Button>
            </ScrollReveal>
          </div>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="relative mt-16 md:mt-20 min-h-[30vh] sm:min-h-[40vh] flex items-center justify-center overflow-hidden bg-zinc-900 shadow-inner py-8 sm:py-0">
        <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url('/admission-banner.png')` }} />
        <div className="absolute inset-0 bg-black/60" />
        <div className="container mx-auto px-4 relative z-10 text-center">
          <ScrollReveal>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-bold text-white drop-shadow-md">
              <span className="text-primary-foreground drop-shadow-lg">Admission</span> Application
            </h1>
            <p className="text-white/90 text-center mt-3 sm:mt-4 max-w-2xl mx-auto text-sm sm:text-lg drop-shadow px-2 sm:px-0">
              {chatbotSettings.admissionsOpen
                ? `Admissions are open for the academic year ${chatbotSettings.admissionsAcademicYear}. Fill out the form below and our team will reach out to you.`
                : "Admissions are currently closed. Check back soon or contact our school office."}
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="container mx-auto px-4 max-w-xl">
          <ScrollReveal>
            <Card>
              <CardContent className="p-8">
                {!chatbotSettings.admissionsOpen ? (
                  <div className="text-center py-6 space-y-4">
                    <div className="h-14 w-14 mx-auto rounded-2xl bg-amber-500/10 flex items-center justify-center">
                      <Lock className="h-7 w-7 text-amber-600" />
                    </div>
                    <h2 className="text-2xl font-display font-bold">Admissions Currently Closed</h2>
                    <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
                      {chatbotSettings.admissionsClosedMessage}
                    </p>
                    <Link to="/contact" className="inline-block pt-2">
                      <Button>Contact School Office</Button>
                    </Link>
                  </div>
                ) : (
                  <>
                <div className="flex items-center gap-3 mb-6">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <GraduationCap className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-xl font-display font-bold">Admission Form</h2>
                    <p className="text-sm text-muted-foreground">
                      Academic Year {chatbotSettings.admissionsAcademicYear}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="student_name">Student's Full Name *</Label>
                    <Input id="student_name" value={form.student_name} onChange={e => setForm(p => ({ ...p, student_name: e.target.value }))} placeholder="Enter student's name" maxLength={100} />
                  </div>
                  <div>
                    <Label htmlFor="parent_name">Parent/Guardian Name *</Label>
                    <Input id="parent_name" value={form.parent_name} onChange={e => setForm(p => ({ ...p, parent_name: e.target.value }))} placeholder="Enter parent's name" maxLength={100} />
                  </div>
                  <div>
                    <Label>Applying for Class *</Label>
                    <Select value={form.class} onValueChange={v => setForm(p => ({ ...p, class: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                      <SelectContent>
                        {classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone Number *</Label>
                    <Input id="phone" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="+977-98XXXXXXXX" maxLength={20} />
                  </div>
                  <div>
                    <Label htmlFor="adm_email">Student's / Guardian's Email Address *</Label>
                    <Input id="adm_email" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="your@email.com" maxLength={255} />
                  </div>
                  <Button type="submit" className="w-full gap-2" disabled={loading}>
                    <GraduationCap className="h-4 w-4" /> {loading ? "Submitting..." : "Submit Application"}
                  </Button>
                </form>
                  </>
                )}
              </CardContent>
            </Card>
          </ScrollReveal>
        </div>
      </section>
      {/* What We Provide to Your Child */}
      <section className="py-12 sm:py-16 bg-secondary/40">
        <div className="container mx-auto px-4 max-w-6xl">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="inline-block text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-primary/10 text-primary mb-3">
                The Shubharambha Promise
              </span>
              <h2 className="text-2xl sm:text-3xl font-display font-bold">
                What We <span className="text-primary">Provide</span> to Your Child
              </h2>
              <p className="text-muted-foreground mt-3 text-sm sm:text-base">
                Every student receives balanced academic care, modern tools, and a safe space to thrive.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {whatWeProvide.map((item, i) => (
              <ScrollReveal key={item.title} delay={i * 0.08}>
                <Card className="h-full hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5">
                  <CardContent className="p-6">
                    <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                      <item.icon className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="text-base sm:text-lg font-display font-semibold mb-2">{item.title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">{item.desc}</p>
                  </CardContent>
                </Card>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* What Your Child Will Become */}
      <section className="py-12 sm:py-16">
        <div className="container mx-auto px-4 max-w-6xl">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="inline-block text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-gold/15 text-gold mb-3">
                Our Vision for Every Student
              </span>
              <h2 className="text-2xl sm:text-3xl font-display font-bold">
                What Your Child <span className="text-gold">Will Become</span>
              </h2>
              <p className="text-muted-foreground mt-3 text-sm sm:text-base">
                Beyond grades, we shape capable, kind, and self-assured young individuals ready for tomorrow.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {whatChildBecomes.map((item, i) => (
              <ScrollReveal key={item.title} delay={i * 0.08}>
                <Card className="h-full border-border hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="h-12 w-12 rounded-xl bg-gold/10 flex items-center justify-center shrink-0">
                        <item.icon className="h-6 w-6 text-gold" />
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-display font-semibold mb-2">{item.title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">{item.desc}</p>
                  </CardContent>
                </Card>
              </ScrollReveal>
            ))}
          </div>

          <div className="mt-10 text-center flex flex-wrap items-center justify-center gap-3">
            <Button type="button" variant="outline" onClick={openShubhuChat} className="gap-2">
              <Bot className="h-4 w-4 text-primary" /> Ask Mr. Shubhu About Admissions
            </Button>
            <a href="tel:+9779855066668">
              <Button type="button" variant="secondary" className="gap-2">
                <Phone className="h-4 w-4" /> Call +977 9855066668
              </Button>
            </a>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};

export default Admission;
