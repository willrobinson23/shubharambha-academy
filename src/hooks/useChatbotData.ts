import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { softwareSupabase } from "@/integrations/supabase/softwareClient";
import {
  CHATBOT_SETTINGS_KEY,
  ChatbotSettings,
  parseChatbotSettings,
} from "@/lib/chatbot";
import {
  SchoolKnowledgeSnapshot,
  SoftwareSchoolKnowledge,
} from "@/lib/chatbotEngine";
import { GALLERY_ALBUMS_KEY, parseGalleryAlbums } from "@/lib/galleryAlbums";
import { HIGHLIGHTED_ITEMS_KEY, parseHighlightedItems } from "@/lib/marquee";

export function useChatbotData(enableFullKnowledge = true) {
  const { data: statsRows, isLoading: statsLoading } = useQuery({
    queryKey: ["site-stats"],
    queryFn: async () => {
      const { data } = await supabase.from("site_stats").select("*");
      return data || [];
    },
  });

  const settings = useMemo<ChatbotSettings>(() => {
    const raw = statsRows?.find((s) => s.key === CHATBOT_SETTINGS_KEY)?.value;
    return parseChatbotSettings(raw);
  }, [statsRows]);

  const { data: events } = useQuery({
    queryKey: ["chatbot-events"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data } = await supabase
        .from("events")
        .select("id, title, description, event_date")
        .order("event_date", { ascending: false })
        .limit(15);
      return data || [];
    },
  });

  const { data: news } = useQuery({
    queryKey: ["chatbot-news"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("news")
        .select("id, title, description, news_date")
        .order("news_date", { ascending: false })
        .limit(15);
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  const { data: achievers } = useQuery({
    queryKey: ["chatbot-achievers"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("achievers")
        .select("id, name, passed_class, gpa")
        .order("created_at", { ascending: false })
        .limit(15);
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  const { data: teamMembers } = useQuery({
    queryKey: ["chatbot-team"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data } = await supabase
        .from("team_members")
        .select("id, name, role")
        .order("created_at", { ascending: true });
      return data || [];
    },
  });

  const { data: supportStaff } = useQuery({
    queryKey: ["chatbot-support-staff"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("support_staff")
        .select("id, name, role")
        .order("created_at", { ascending: true });
      if (error && error.code !== "42P01") throw error;
      return data || [];
    },
  });

  const { data: testimonials } = useQuery({
    queryKey: ["chatbot-testimonials"],
    enabled: enableFullKnowledge && settings.enabled,
    queryFn: async () => {
      const { data } = await supabase
        .from("testimonials")
        .select("id, name, role, quote")
        .eq("approved", true)
        .limit(10);
      return data || [];
    },
  });

  // Safe read-only data from Shubharambha Software Supabase.
  // STRICTLY excludes students, guardians, attendance, marks, results, messages,
  // and any personal contact/credential/ID columns (email, phone, address, citizenship, blood_group, dob, employee_code, salary_type).
  const { data: softwareData } = useQuery<SoftwareSchoolKnowledge>({
    queryKey: ["chatbot-software-school-data"],
    enabled: enableFullKnowledge && settings.enabled,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const [
        usersRes,
        staffsRes,
        teacherClassesRes,
        teacherSubjectsRes,
        subjectsRes,
        sectionsRes,
        yearsRes,
        calendarRes,
      ] = await Promise.all([
        softwareSupabase
          .from("users")
          .select(
            "id, name, role, designation, level, is_class_teacher, class_teacher_class, class_teacher_section"
          )
          .in("role", ["teacher", "admin"]),
        softwareSupabase.from("staffs").select("id, name, post"),
        softwareSupabase
          .from("teachers_classes")
          .select("teacher_id, class_name, section, academic_year"),
        softwareSupabase
          .from("teachers_subjects")
          .select("teacher_id, class_name, section, subject_name, academic_year"),
        softwareSupabase
          .from("subjects")
          .select("class_name, subject_name, is_internal"),
        softwareSupabase.from("school_sections").select("name"),
        softwareSupabase.from("school_academic_years").select("name"),
        softwareSupabase
          .from("calendar_events")
          .select("date_bs, title, type, description")
          .order("date_bs", { ascending: false })
          .limit(100),
      ]);

      return {
        teachers: (usersRes.data || []).map((u) => ({
          id: String(u.id),
          name: String(u.name || ""),
          role: String(u.role || ""),
          designation: u.designation ? String(u.designation) : null,
          level: u.level ? String(u.level) : null,
          is_class_teacher: Boolean(u.is_class_teacher),
          class_teacher_class: u.class_teacher_class
            ? String(u.class_teacher_class)
            : null,
          class_teacher_section: u.class_teacher_section
            ? String(u.class_teacher_section)
            : null,
        })),
        staffs: (staffsRes.data || []).map((s) => ({
          id: String(s.id),
          name: String(s.name || ""),
          post: String(s.post || ""),
        })),
        teacherClasses: (teacherClassesRes.data || []).map((tc) => ({
          teacher_id: String(tc.teacher_id || ""),
          class_name: String(tc.class_name || ""),
          section: String(tc.section || ""),
          academic_year: String(tc.academic_year || ""),
        })),
        teacherSubjects: (teacherSubjectsRes.data || []).map((ts) => ({
          teacher_id: String(ts.teacher_id || ""),
          class_name: String(ts.class_name || ""),
          section: String(ts.section || ""),
          subject_name: String(ts.subject_name || ""),
          academic_year: String(ts.academic_year || ""),
        })),
        subjects: (subjectsRes.data || []).map((sub) => ({
          class_name: String(sub.class_name || ""),
          subject_name: String(sub.subject_name || ""),
          is_internal: Boolean(sub.is_internal),
        })),
        sections: (sectionsRes.data || [])
          .map((sec) => String(sec.name || ""))
          .filter(Boolean),
        academicYears: (yearsRes.data || [])
          .map((yr) => String(yr.name || ""))
          .filter(Boolean),
        calendarEvents: (calendarRes.data || []).map((ev) => ({
          date_bs: String(ev.date_bs || ""),
          title: String(ev.title || ""),
          type: String(ev.type || ""),
          description: ev.description ? String(ev.description) : null,
        })),
      };
    },
  });

  const knowledge = useMemo<SchoolKnowledgeSnapshot>(() => {
    const statsMap: Record<string, string> = {};
    for (const row of statsRows || []) {
      statsMap[row.key] = row.value;
    }
    const albums = parseGalleryAlbums(statsMap[GALLERY_ALBUMS_KEY]);
    const highlighted = parseHighlightedItems(statsMap[HIGHLIGHTED_ITEMS_KEY]);

    return {
      stats: statsMap,
      events: events || [],
      news: news || [],
      achievers: achievers || [],
      teamMembers: teamMembers || [],
      supportStaff: supportStaff || [],
      testimonials: testimonials || [],
      albums,
      highlightedEventIds: highlighted.eventIds,
      highlightedNewsIds: highlighted.newsIds,
      softwareData,
    };
  }, [
    statsRows,
    events,
    news,
    achievers,
    teamMembers,
    supportStaff,
    testimonials,
    softwareData,
  ]);

  return {
    settings,
    knowledge,
    isLoading: statsLoading,
  };
}
