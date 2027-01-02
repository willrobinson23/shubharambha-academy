import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PublicLayout } from "@/components/PublicLayout";
import { ScrollReveal } from "@/components/ScrollReveal";
import { openShubhuChat } from "@/components/PageCTABanner";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MapPin, Phone, Mail, Clock, Send, Bot, ExternalLink, GraduationCap, Facebook } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const FACEBOOK_URL = "https://www.facebook.com/profile.php?id=100057425052347";
const TIKTOK_URL = "https://www.tiktok.com/@lyceumschool100?is_from_webapp=1&sender_device=pc";

const TikTokIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
  </svg>
);

const Contact = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", message: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toast({ title: "All fields are required", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("contact_messages").insert([form]);
    setLoading(false);
    if (error) {
      toast({ title: "Failed to send message", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Message sent!", description: "We'll get back to you soon." });
      setForm({ name: "", email: "", message: "" });
    }
  };

  return (
    <PublicLayout>
      <section className="relative mt-16 md:mt-20 min-h-[30vh] sm:min-h-[40vh] flex items-center justify-center overflow-hidden bg-zinc-900 shadow-inner py-8 sm:py-0">
        <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url('/contact-banner.png')` }} />
        <div className="absolute inset-0 bg-black/60" />
        <div className="container mx-auto px-4 relative z-10 text-center">
          <ScrollReveal>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-bold text-white drop-shadow-md">
              Get in <span className="text-primary-foreground drop-shadow-lg">Touch</span>
            </h1>
            <p className="text-white/90 mt-3 sm:mt-4 max-w-2xl mx-auto text-sm sm:text-lg drop-shadow px-2 sm:px-0">
              Have questions? We'd love to hear from you. Reach out and we'll get back to you as soon as possible.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="grid md:grid-cols-12 gap-8">
            <ScrollReveal className="md:col-span-6">
              <Card>
                <CardContent className="p-8">
                  <h2 className="text-2xl font-display font-bold mb-6">Send a Message</h2>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <Label htmlFor="name">Your Name</Label>
                      <Input id="name" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Enter your full name" maxLength={100} />
                    </div>
                    <div>
                      <Label htmlFor="email">Email Address</Label>
                      <Input id="email" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="your@email.com" maxLength={255} />
                    </div>
                    <div>
                      <Label htmlFor="message">Message</Label>
                      <Textarea id="message" value={form.message} onChange={e => setForm(p => ({ ...p, message: e.target.value }))} placeholder="How can we help you?" rows={5} maxLength={1000} />
                    </div>
                    <Button type="submit" className="w-full gap-2" disabled={loading}>
                      <Send className="h-4 w-4" /> {loading ? "Sending..." : "Send Message"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </ScrollReveal>

            <ScrollReveal delay={0.15} className="md:col-span-6">
              <div className="space-y-6">
                <Card>
                  <CardContent className="p-6">
                    <h3 className="text-lg font-display font-semibold mb-4">Contact Information</h3>
                    <div className="space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                          <MapPin className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Address</p>
                          <p className="text-sm text-muted-foreground">Ratnanagar-10, Harihar Tole, Chitwan, Nepal</p>
                          <p className="text-xs text-muted-foreground/85 mt-1">
                            Previously at <span className="font-medium">Nipani, Ratnanagar-1</span> (formerly <span className="font-medium">Lyceum International Model School</span>)
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Phone className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Phone</p>
                          <a href="tel:+9779855066668" className="text-sm text-primary hover:underline block">
                            +977 9855066668
                          </a>
                          <a href="tel:+9779855077668" className="text-sm text-primary hover:underline block">
                            +977 9855077668
                          </a>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Mail className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Email</p>
                          <a
                            href="mailto:academyshubharambha52@gmail.com"
                            className="text-sm text-primary hover:underline break-all"
                          >
                            academyshubharambha52@gmail.com
                          </a>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Clock className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Office Hours</p>
                          <p className="text-sm text-muted-foreground">Sun-Fri: 10:00 AM - 4:00 PM</p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                      <a href="tel:+9779855066668" className="shrink-0">
                        <Button size="sm" className="h-7 px-2 text-[11px] gap-1 whitespace-nowrap">
                          <Phone className="h-3 w-3" /> Call Now
                        </Button>
                      </a>
                      <a
                        href="https://maps.google.com/?q=27.625928,84.5016077"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0"
                      >
                        <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1 whitespace-nowrap">
                          <ExternalLink className="h-3 w-3" /> Google Maps
                        </Button>
                      </a>
                      <Link to="/admission" className="shrink-0">
                        <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1 whitespace-nowrap">
                          <GraduationCap className="h-3 w-3" /> Apply Now
                        </Button>
                      </Link>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={openShubhuChat}
                        className="h-7 px-2 text-[11px] gap-1 whitespace-nowrap shrink-0"
                      >
                        <Bot className="h-3 w-3" /> Ask Mr. Shubhu
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Follow Us */}
                <Card>
                  <CardContent className="p-6">
                    <h3 className="text-lg font-display font-semibold mb-1">Follow Us</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Stay connected with school events, student highlights, and daily updates.
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-[140px]">
                        <Button variant="outline" className="w-full gap-2 hover:text-[#1877F2] hover:border-[#1877F2]/50">
                          <Facebook className="h-4 w-4 text-[#1877F2]" /> Facebook
                        </Button>
                      </a>
                      <a href={TIKTOK_URL} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-[140px]">
                        <Button variant="outline" className="w-full gap-2 hover:text-foreground hover:border-foreground/50">
                          <TikTokIcon className="h-4 w-4" /> TikTok
                        </Button>
                      </a>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-0 overflow-hidden rounded-lg">
                    <iframe
                      src="https://maps.google.com/maps?width=100%25&height=256&hl=en&q=27.625928,84.5016077+(Shubharambha%20Academy)&t=&z=17&ie=UTF8&iwloc=B&output=embed"
                      width="100%"
                      height="256"
                      style={{ border: 0 }}
                      allowFullScreen={true}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      title="Shubharambha Academy Location"
                    ></iframe>
                  </CardContent>
                </Card>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};

export default Contact;
