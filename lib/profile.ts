export type SkillGroup = {
  category: string;
  items: string[];
};

export type ExperienceItem = {
  period: string;
  role: string;
  organization: string;
  summary: string;
};

export type SocialLink = {
  label: string;
  href: string;
  external?: boolean;
};

/**
 * Editable personal profile data displayed in the final Home / Sanctuary section.
 * Replace placeholder entries with your real bio, experience, links, and resume path.
 */
export const profile = {
  name: "Vladislav Solomonov",
  role: "Developer · Creative Coder",
  eyebrow: "Destination Reached · Home",
  headline: "Thanks for traveling with me.",
  bio: [
    "I'm a developer and creative coder who enjoys building playful, tactile digital experiences at the intersection of engineering, mathematics, and interactive visual design.",
    "Update this short introduction in lib/profile.ts with your personal story, current focus, and what you love building.",
  ],
  skills: [
    {
      category: "Frontend & Interactive",
      items: ["TypeScript", "React", "Next.js", "HTML5 Canvas", "SCSS / Tailwind"],
    },
    {
      category: "3D & Creative Code",
      items: ["Three.js", "React Three Fiber", "GLSL Shaders", "GSAP", "Motion Design"],
    },
    {
      category: "Tools & Engineering",
      items: ["Node.js", "Git", "REST APIs", "Performance Tuning", "UI Systems"],
    },
  ] satisfies SkillGroup[],
  experience: [
    {
      period: "Present",
      role: "Independent Developer & Creative Technologist",
      organization: "Personal Studio / Placeholder",
      summary:
        "Designing and engineering interactive web experiences, experiments, and playful interfaces. Edit in lib/profile.ts.",
    },
    {
      period: "Previous",
      role: "Frontend / Full-Stack Role (Placeholder)",
      organization: "Organization Name",
      summary:
        "Add your previous roles, collaborations, academic work, or milestones here in lib/profile.ts.",
    },
    {
      period: "Background",
      role: "Mathematics & Computer Science (Placeholder)",
      organization: "Education / Studies",
      summary:
        "Add your degree, coursework, or foundational background here in lib/profile.ts.",
    },
  ] satisfies ExperienceItem[],
  contact: {
    email: "vladislav.solomonov247@gmail.com",
    resumeUrl: "/cv.html",
    resumeLabel: "Download Resume",
    socials: [
      { label: "GitHub", href: "https://github.com/vlat247", external: true },
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/in/vladislav-solomonov",
        external: true,
      },
      { label: "X / Twitter", href: "https://x.com", external: true },
    ] satisfies SocialLink[],
  },
};
