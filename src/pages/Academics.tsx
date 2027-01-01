import { useState } from "react";
import { Link } from "react-router-dom";
import { PublicLayout } from "@/components/PublicLayout";
import { ScrollReveal } from "@/components/ScrollReveal";
import { PageCTABanner } from "@/components/PageCTABanner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Baby, BookOpen, GraduationCap, Monitor, Library, Dumbbell, Coffee, ClipboardCheck, Globe2, Landmark, Mic, Sparkles, Puzzle, ChevronDown, ArrowRight } from "lucide-react";

const programs = [
  {
    icon: Baby,
    title: "Nursery",
    grades: "Ages 3-5",
    desc: "A nurturing start with play-based learning, creativity, and social development.",
    highlights: ["Sensory & play-based activities", "Early Phonics & storytelling", "Safe, caring classroom environment"],
  },
  {
    icon: BookOpen,
    title: "Pre Primary School",
    grades: "Class LKG - UKG",
    desc: "Building strong foundations in reading, writing, math, and critical thinking.",
    highlights: ["Phonics & English diction", "Foundational numeracy & Nepali", "Creative art, music & motor skills"],
  },
  {
    icon: BookOpen,
    title: "Primary School",
    grades: "Class 1-5",
    desc: "Building strong foundations in reading, writing, math, and critical thinking.",
    highlights: ["Continuous Assessment System (CAS)", "Phonics, grammar & reading clubs", "Project-based discovery & quizzes"],
  },
  {
    icon: GraduationCap,
    title: "Middle School",
    grades: "Class 6-8",
    desc: "Expanding horizons with science, social studies, and extracurricular activities.",
    highlights: ["Science & computer lab practicals", "Debate, elocution & spelling bees", "BLE-focused conceptual mastery"],
  },
  {
    icon: GraduationCap,
    title: "Secondary School",
    grades: "Class 9-10 (SEE)",
    desc: "Intensive preparation for the SEE examinations with focused subject training.",
    highlights: ["Dedicated SEE board preparation", "Optional Math, Economics & Account", "Regular mock tests & personal mentoring"],
  },
  {
    icon: GraduationCap,
    title: "Higher Secondary (+2) (Rolling out soon)",
    grades: "Class 11-12",
    desc: "Science and Management streams with career-focused education and guidance.",
    highlights: ["Science & Management streams", "University & career counseling", "Modern labs & research projects"],
    comingSoon: true,
  },
];

const casMilestones = [
  {
    icon: Globe2,
    badge: "Global Evolution",
    title: "From Memorization to Holistic Learning",
    desc: "Countries like Finland, the UK, and Australia pioneered Formative & Continuous Assessment—shifting focus from one-day final exams to everyday curiosity, projects, and skill mastery.",
  },
  {
    icon: Landmark,
    badge: "Who Brought It to Nepal",
    title: "Introduced by CDC, Ministry of Education",
    desc: "In Nepal, the Continuous Assessment System (CAS) was introduced by the Curriculum Development Centre (CDC) under the Ministry of Education—starting with BPEP II (2056 B.S. / 2000 AD) and expanding nationwide.",
  },
  {
    icon: ClipboardCheck,
    badge: "At Shubharambha Academy",
    title: "Modern, Child-Friendly Evaluation",
    desc: "We apply today's evolved CAS with structured rubrics, portfolios, class participation, creative projects, and regular feedback—reducing exam fear and nurturing confident learners.",
  },
];

const specialAcademicFocus = [
  {
    icon: Mic,
    tag: "Special Subject",
    title: "Phonics & English Diction",
    desc: "Dedicated Phonics classes build strong sound-letter recognition, natural pronunciation, clear English diction, reading fluency, and confident speaking from early grades.",
  },
  {
    icon: Sparkles,
    tag: "Co-Curricular",
    title: "Different Academic Activities",
    desc: "Regular Spelling Bees, Debate & Elocution, Quiz Contests, Science & Math Exhibitions, Reading Clubs, and Project Presentations bring classroom concepts to life.",
  },
  {
    icon: Puzzle,
    tag: "Skill Building",
    title: "Activity-Based & Practical Learning",
    desc: "Hands-on lab experiments, creative writing, group problem-solving, and presentation tasks ensure every student learns by doing—not just memorizing.",
  },
];

const facilities = [
  { icon: Monitor, title: "Computer Lab", desc: "Modern computer lab with high-speed internet and latest software for digital literacy." },
  { icon: Library, title: "Library", desc: "A vast collection of textbooks, reference materials, newspapers, and digital resources." },
  { icon: Dumbbell, title: "Sports Facilities", desc: "Football ground, basketball court, indoor games, and regular sports training programs." },
  { icon: Coffee, title: "Home Friendly Cafeteria", desc: "Healthy, hygienic, and home-like meals prepared with care for our students." },
];

const Academics = () => {
  const [expandedProgram, setExpandedProgram] = useState<string | null>("Nursery");

  return (
  <PublicLayout>
    <section className="relative mt-16 md:mt-20 min-h-[30vh] sm:min-h-[40vh] flex items-center justify-center overflow-hidden bg-zinc-900 shadow-inner py-8 sm:py-0">
      <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url('/hero4.jpg')` }} />
      <div className="absolute inset-0 bg-black/60" />
      <div className="container mx-auto px-4 relative z-10 text-center">
        <ScrollReveal>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-bold text-white drop-shadow-md">
            Academic <span className="text-primary-foreground drop-shadow-lg">Programs</span>
          </h1>
          <p className="text-white/90 mt-3 sm:mt-4 max-w-2xl mx-auto text-sm sm:text-lg drop-shadow px-2 sm:px-0">
            From early childhood to higher secondary, we offer a comprehensive curriculum designed to develop well-rounded individuals.
          </p>
        </ScrollReveal>
      </div>
    </section>

    <section className="py-12 sm:py-16">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="space-y-4">
          {programs.map((p, i) => {
            const isExpanded = expandedProgram === p.title;
            return (
              <ScrollReveal key={p.title} delay={i * 0.06}>
                <Card
                  className={`transition-all duration-300 cursor-pointer ${
                    isExpanded ? "ring-1 ring-primary/40 shadow-lg" : "hover:shadow-md hover:-translate-y-0.5"
                  }`}
                  onClick={() => setExpandedProgram(isExpanded ? null : p.title)}
                >
                  <CardContent className="p-6">
                    <div className="flex items-start gap-5">
                      <div className="h-14 w-14 shrink-0 rounded-xl bg-primary/10 flex items-center justify-center">
                        <p.icon className="h-7 w-7 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 flex-wrap">
                            <h3 className="text-base sm:text-xl font-display font-semibold">{p.title}</h3>
                            <span className="text-xs bg-gold/10 text-gold font-semibold px-3 py-1 rounded-full">{p.grades}</span>
                          </div>
                          <ChevronDown
                            className={`h-5 w-5 text-muted-foreground shrink-0 transition-transform duration-200 ${
                              isExpanded ? "rotate-180 text-primary" : ""
                            }`}
                          />
                        </div>
                        <p className="text-muted-foreground mt-2 leading-relaxed">{p.desc}</p>

                        {isExpanded && (
                          <div className="mt-4 pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-200">
                            <ul className="space-y-1.5 text-sm text-foreground/90">
                              {p.highlights.map((hl) => (
                                <li key={hl} className="flex items-center gap-2">
                                  <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                                  {hl}
                                </li>
                              ))}
                            </ul>
                            {p.comingSoon ? (
                              <Button
                                type="button"
                                size="sm"
                                disabled
                                aria-disabled="true"
                                onClick={(e) => e.stopPropagation()}
                                className="shrink-0 gap-1.5 opacity-60 cursor-not-allowed"
                              >
                                Apply Now (Coming Soon)
                              </Button>
                            ) : (
                              <Link
                                to="/admission"
                                onClick={(e) => e.stopPropagation()}
                                className="shrink-0"
                              >
                                <Button size="sm" className="gap-1.5">
                                  Apply Now <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>

    {/* Evolving CAS System */}
    <section className="py-12 sm:py-16 bg-secondary/40">
      <div className="container mx-auto px-4 max-w-6xl">
        <ScrollReveal>
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="inline-block text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-primary/10 text-primary mb-3">
              Modern Assessment Philosophy
            </span>
            <h2 className="text-2xl sm:text-3xl font-display font-bold">
              The Evolving <span className="text-primary">CAS System</span>
            </h2>
            <p className="text-muted-foreground mt-3 text-sm sm:text-base leading-relaxed">
              The Continuous Assessment System (CAS) evaluates a student&apos;s ongoing progress rather than relying solely on high-stakes year-end exams—supporting steady growth every single day.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {casMilestones.map((item, i) => (
            <ScrollReveal key={item.title} delay={i * 0.1}>
              <Card className="h-full border-border hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5">
                <CardContent className="p-7 flex flex-col h-full">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                      <item.icon className="h-6 w-6 text-primary" />
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-gold/15 text-gold">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="text-lg font-display font-semibold mb-2">{item.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{item.desc}</p>
                </CardContent>
              </Card>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>

    {/* Phonics & Academic Activities */}
    <section className="py-12 sm:py-16">
      <div className="container mx-auto px-4 max-w-6xl">
        <ScrollReveal>
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="inline-block text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-gold/15 text-gold mb-3">
              Beyond Textbooks
            </span>
            <h2 className="text-2xl sm:text-3xl font-display font-bold">
              Phonics &amp; <span className="text-gold">Academic Activities</span>
            </h2>
            <p className="text-muted-foreground mt-3 text-sm sm:text-base leading-relaxed">
              Alongside our core curriculum, we offer Phonics as a special subject to strengthen students&apos; English diction alongside engaging academic activities all year round.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {specialAcademicFocus.map((item, i) => (
            <ScrollReveal key={item.title} delay={i * 0.1}>
              <Card className="h-full border-border hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5">
                <CardContent className="p-7">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-12 w-12 rounded-xl bg-gold/10 flex items-center justify-center shrink-0">
                      <item.icon className="h-6 w-6 text-gold" />
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                      {item.tag}
                    </span>
                  </div>
                  <h3 className="text-lg font-display font-semibold mb-2">{item.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{item.desc}</p>
                </CardContent>
              </Card>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>

    <section className="py-12 sm:py-16 bg-secondary/50">
      <div className="container mx-auto px-4">
        <ScrollReveal>
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-center mb-12">
            Our <span className="text-gold">Facilities</span>
          </h2>
        </ScrollReveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
          {facilities.map((f, i) => (
            <ScrollReveal key={f.title} delay={i * 0.1}>
              <Card className="text-center hover:shadow-lg transition-shadow h-full">
                <CardContent className="p-8">
                  <div className="h-14 w-14 mx-auto rounded-xl bg-gold/10 flex items-center justify-center mb-4">
                    <f.icon className="h-7 w-7 text-gold" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-display font-semibold mb-2">{f.title}</h3>
                  <p className="text-muted-foreground text-sm">{f.desc}</p>
                </CardContent>
              </Card>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>

    <PageCTABanner
      title="Want to Learn More About Our Curriculum?"
      subtitle="Enroll your child for the 2083 B.S. academic session or ask Mr. Shubhu about subjects, Phonics, and CAS evaluation."
      primaryLabel="Apply for Admission"
      primaryTo="/admission"
      secondaryLabel="Meet Our Teachers"
      secondaryTo="/about"
    />
  </PublicLayout>
  );
};

export default Academics;
