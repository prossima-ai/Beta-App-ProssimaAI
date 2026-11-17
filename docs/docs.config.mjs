// Uday docs site configuration.
//
// The docs live at https://uday.prossimatech.com/docs — static files on the
// same Hostinger hosting as the SPA. This config drives the build: section
// ordering, site identity, and the machine-readable layer (llms.txt).

export const SITE = {
  name: "Uday",
  productName: "Uday",
  company: "Prossima",
  tagline: "Uday Documentation — your AI workspace",
  baseUrl: "https://uday.prossimatech.com",
  basePath: "/docs",
  llmsDescription:
    "Official documentation for Uday, the AI workspace by Prossima: using agents, tools and connections, Pods, automation, administration, billing, and support.",
};

// Section order = sidebar order. Only sections that have at least one content
// page are rendered. `dir` is the folder under docs/content.
export const SECTIONS = [
  { dir: "start", title: "Start here", icon: "🚀" },
  { dir: "agents", title: "Agents", icon: "🤖" },
  { dir: "tools", title: "Tools & connections", icon: "🔧" },
  { dir: "automation", title: "Automation", icon: "⏰" },
  { dir: "knowledge", title: "Knowledge & data", icon: "📚" },
  { dir: "pods", title: "Pods", icon: "👥" },
  { dir: "admin", title: "For admins", icon: "⚙️" },
  { dir: "support", title: "Support", icon: "🆘" },
  { dir: "use-cases", title: "Use cases & playbooks", icon: "🎯" },
  { dir: "learn", title: "Learning tracks", icon: "🎓" },
  { dir: "developers", title: "For developers", icon: "💻" },
  { dir: "changelog", title: "Changelog", icon: "📝" },
];
