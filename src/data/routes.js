// =====================================================================
// ROUTE REGISTRY — the single source of truth for every public page.
//
// Used by:
//   - src/App.jsx              (homepage cards, categories)
//   - src/components/SEO.jsx   (default metadata per page)
//   - src/components/RelatedTools.jsx (internal links)
//   - scripts/prerender.mjs    (static HTML per route + sitemap.xml)
//   - src/pages/admin/*        (SEO management defaults)
//
// Keyword choices are based on US keyword data pulled 2026-11-14
// (see docs/keyword-data-us-2026-11.csv and docs/SEO-REPORT.md).
// =====================================================================

export const CATEGORIES = [
  { id: "image", title: "Image Tools", icon: "🖼️" },
  { id: "pdf", title: "PDF Tools", icon: "📄" },
  { id: "text", title: "Text Tools", icon: "📝" },
  { id: "calculators", title: "Calculators", icon: "🧮" },
  { id: "developer", title: "Developer Tools", icon: "💻" },
  { id: "converters", title: "Converters", icon: "🔄" },
];

export const TOOLS = [
  {
    path: "/youtube-transcript-generator",
    name: "YouTube Transcript Generator",
    icon: "🎬",
    category: "text",
    cardDescription: "Get the transcript of any YouTube video that has captions.",
    seo: {
      title: "YouTube Transcript Generator – Get Video Transcripts Free",
      description:
        "Paste a YouTube link and get the full video transcript in seconds. Copy or download it as text, with or without timestamps. Free, no sign-up.",
      primaryKeyword: "youtube transcript",
      secondaryKeywords: [
        "youtube transcript generator",
        "youtube to transcript",
        "youtube transcript extractor",
        "get transcript of youtube video",
        "youtube video to text",
      ],
    },
    related: ["/word-counter", "/qr-code-generator", "/image-compressor"],
    priority: 0.9,
  },
  {
    path: "/image-compressor",
    name: "Image Compressor",
    icon: "🗜️",
    category: "image",
    cardDescription: "Compress JPG, PNG and WebP images to a smaller file size.",
    seo: {
      title: "Image Compressor – Compress JPEG & PNG Images Online Free",
      description:
        "Compress JPEG, PNG and WebP images online for free. Reduce image size to a target like 100KB right in your browser — no upload, no sign-up.",
      primaryKeyword: "image compressor",
      secondaryKeywords: ["compress image", "compress jpeg", "compress image to 100kb", "reduce image size"],
    },
    related: ["/image-resizer", "/jpg-to-png", "/png-to-jpg", "/pdf-compressor"],
    priority: 0.9,
  },
  {
    path: "/image-resizer",
    name: "Image Resizer",
    icon: "📐",
    category: "image",
    cardDescription: "Resize images to exact pixel width and height.",
    seo: {
      title: "Image Resizer – Resize Images Online to Any Size Free",
      description:
        "Resize JPG, PNG and WebP images online to exact width and height in pixels. Keep the aspect ratio and download instantly. Free and private.",
      primaryKeyword: "image resizer",
      secondaryKeywords: ["resize image", "resize image online", "resize image to 20kb", "photo resizer"],
    },
    related: ["/image-compressor", "/background-remover", "/jpg-to-png"],
    priority: 0.9,
  },
  {
    path: "/background-remover",
    name: "Background Remover",
    icon: "✂️",
    category: "image",
    cardDescription: "Remove the background from a photo and get a transparent PNG.",
    seo: {
      title: "Background Remover – Make a Transparent Background Free",
      description:
        "Remove the background from any image automatically and download a transparent PNG. Runs in your browser, so your photo is never uploaded.",
      primaryKeyword: "background remover",
      secondaryKeywords: ["remove background", "transparent background maker", "remove background from image"],
    },
    related: ["/watermark-remover", "/image-resizer", "/image-compressor"],
    priority: 0.8,
  },
  {
    path: "/watermark-remover",
    name: "Watermark Remover",
    icon: "💧",
    category: "image",
    cardDescription: "Automatically remove watermarks from photos and videos.",
    // Only indexed and listed when a backend URL is configured at build time.
    requiresEnv: "VITE_WATERMARK_API_URL",
    seo: {
      title: "Watermark Remover – Remove Watermark from Photo & Video",
      description:
        "Free AI watermark remover for images and videos. Removes text, logo and username watermarks automatically and keeps quality, audio and frame rate.",
      primaryKeyword: "watermark remover",
      secondaryKeywords: ["remove watermark from photo", "remove watermark from video", "remove watermark from image", "ai watermark remover", "video watermark remover"],
    },
    related: ["/background-remover", "/image-compressor", "/image-resizer"],
    priority: 0.8,
  },
  {
    path: "/jpg-to-png",
    name: "JPG to PNG",
    icon: "🔄",
    category: "converters",
    cardDescription: "Convert JPG and JPEG images to PNG.",
    seo: {
      title: "JPG to PNG Converter – Convert JPG to PNG Online Free",
      description:
        "Convert JPG and JPEG images to high-quality PNG files in seconds. Free JPG to PNG converter that works in your browser — no upload needed.",
      primaryKeyword: "jpg to png",
      secondaryKeywords: ["jpg to png converter", "convert jpg to png", "jpeg to png"],
    },
    related: ["/png-to-jpg", "/image-compressor", "/jpg-to-pdf"],
    priority: 0.8,
  },
  {
    path: "/png-to-jpg",
    name: "PNG to JPG",
    icon: "🔁",
    category: "converters",
    cardDescription: "Convert PNG images to smaller JPG files.",
    seo: {
      title: "PNG to JPG Converter – Convert PNG to JPG Online Free",
      description:
        "Convert PNG images to JPG online for free. Choose quality and background color for transparent areas, then download. Nothing is uploaded.",
      primaryKeyword: "png to jpg",
      secondaryKeywords: ["png to jpg converter", "convert png to jpg", "png to jpeg"],
    },
    related: ["/jpg-to-png", "/image-compressor", "/jpg-to-pdf"],
    priority: 0.8,
  },
  {
    path: "/pdf-compressor",
    name: "PDF Compressor",
    icon: "📄",
    category: "pdf",
    cardDescription: "Reduce PDF file size quickly in your browser.",
    seo: {
      title: "Compress PDF – Reduce PDF File Size Online Free",
      description:
        "Compress PDF files online for free and reduce PDF size for email and uploads. Browser-based PDF compressor — your files stay on your device.",
      primaryKeyword: "compress pdf",
      secondaryKeywords: ["pdf compressor", "reduce pdf size", "compress pdf to 100kb"],
    },
    related: ["/jpg-to-pdf", "/pdf-to-jpg", "/image-compressor"],
    priority: 0.8,
  },
  {
    path: "/jpg-to-pdf",
    name: "JPG to PDF",
    icon: "📑",
    category: "pdf",
    cardDescription: "Combine one or more JPG images into a PDF.",
    seo: {
      title: "JPG to PDF Converter – Convert Images to PDF Free",
      description:
        "Convert JPG images to PDF online for free. Combine multiple photos into one PDF, reorder pages and download instantly. No sign-up required.",
      primaryKeyword: "jpg to pdf",
      secondaryKeywords: ["convert jpg to pdf", "jpg to pdf converter", "image to pdf"],
    },
    related: ["/pdf-to-jpg", "/pdf-compressor", "/image-compressor"],
    priority: 0.8,
  },
  {
    path: "/pdf-to-jpg",
    name: "PDF to JPG",
    icon: "🖼️",
    category: "pdf",
    cardDescription: "Convert each PDF page into a JPG image.",
    seo: {
      title: "PDF to JPG Converter – Convert PDF Pages to Images Free",
      description:
        "Free PDF to JPG converter: turn every page of a PDF into a high-quality JPG image and download them. Works in your browser, no upload.",
      primaryKeyword: "pdf to jpg converter",
      secondaryKeywords: ["pdf to jpg", "convert pdf to jpg", "pdf to image"],
    },
    related: ["/jpg-to-pdf", "/pdf-compressor", "/image-compressor"],
    priority: 0.8,
  },
  {
    path: "/word-counter",
    name: "Word Counter",
    icon: "📝",
    category: "text",
    cardDescription: "Count words, characters, sentences and paragraphs.",
    seo: {
      title: "Word Counter – Free Online Word & Character Count Tool",
      description:
        "Count words, characters, sentences and paragraphs as you type. Free online word counter and character counter with reading time.",
      primaryKeyword: "word counter",
      secondaryKeywords: ["word count", "character counter", "word count tool"],
    },
    related: ["/youtube-transcript-generator", "/percentage-calculator", "/qr-code-generator"],
    priority: 0.8,
  },
  {
    path: "/qr-code-generator",
    name: "QR Code Generator",
    icon: "🔗",
    category: "developer",
    cardDescription: "Create QR codes for links and text.",
    seo: {
      title: "Free QR Code Generator – Create a QR Code (No Sign-Up)",
      description:
        "Create a QR code for any link or text and download it as an image. Free QR code generator with no sign-up, no watermark and no expiry.",
      primaryKeyword: "qr code generator",
      secondaryKeywords: ["free qr code generator", "qr code maker", "create qr code"],
    },
    related: ["/word-counter", "/image-resizer", "/youtube-transcript-generator"],
    priority: 0.7,
  },
  {
    path: "/percentage-calculator",
    name: "Percentage Calculator",
    icon: "🧮",
    category: "calculators",
    cardDescription: "Percent of a number, increase and decrease.",
    seo: {
      title: "Percentage Calculator – Percent, Increase & Decrease",
      description:
        "Free percentage calculator: find X% of a number, what percent one number is of another, and percentage increase or decrease, with formulas.",
      primaryKeyword: "percentage calculator",
      secondaryKeywords: ["percent calculator", "percentage increase calculator", "percentage change calculator"],
    },
    related: ["/age-calculator", "/bmi-calculator", "/word-counter"],
    priority: 0.9,
  },
  {
    path: "/age-calculator",
    name: "Age Calculator",
    icon: "🎂",
    category: "calculators",
    cardDescription: "Exact age in years, months and days from date of birth.",
    seo: {
      title: "Age Calculator by Date of Birth – Exact Age in Years",
      description:
        "Calculate your exact age from your date of birth in years, months and days. Free chronological age calculator with days until your next birthday.",
      primaryKeyword: "age calculator",
      secondaryKeywords: ["age calculator by date of birth", "chronological age calculator", "calculate age"],
    },
    related: ["/percentage-calculator", "/bmi-calculator"],
    priority: 0.9,
  },
  {
    path: "/bmi-calculator",
    name: "BMI Calculator",
    icon: "⚖️",
    category: "calculators",
    cardDescription: "Body Mass Index from your height and weight.",
    seo: {
      title: "BMI Calculator – Body Mass Index for Men & Women",
      description:
        "Calculate your Body Mass Index from height and weight and see your BMI category. Free BMI calculator for adult men and women.",
      primaryKeyword: "bmi calculator",
      secondaryKeywords: ["body mass index calculator", "bmi calculator women", "bmi calculator men"],
    },
    related: ["/age-calculator", "/percentage-calculator"],
    priority: 0.8,
  },
];

export const BLOG_POSTS = [
  {
    path: "/blog/how-to-get-youtube-transcript",
    name: "How to Get the Transcript of a YouTube Video",
    date: "2026-12-04",
    seo: {
      title: "How to Get the Transcript of a YouTube Video (Free)",
      description:
        "Get the full transcript of any YouTube video with captions in seconds: paste the link below, click Get Transcript, then copy or download it.",
      primaryKeyword: "how to get transcript of youtube video",
      secondaryKeywords: ["youtube transcript", "get youtube transcript", "youtube video to text"],
    },
    related: ["/youtube-transcript-generator", "/word-counter"],
  },
  {
    path: "/blog/how-to-calculate-percentage",
    name: "How to Calculate Percentage",
    date: "2026-11-14",
    seo: {
      title: "How to Calculate Percentage: Formulas & Examples",
      description:
        "Learn how to calculate a percentage, percentage increase and decrease, and what percent one number is of another, with worked examples.",
      primaryKeyword: "how to calculate percentage",
      secondaryKeywords: ["percentage formula", "percentage increase formula"],
    },
    related: ["/percentage-calculator"],
  },
  {
    path: "/blog/jpg-vs-png",
    name: "JPG vs PNG",
    date: "2026-11-14",
    seo: {
      title: "JPG vs PNG: Which Image Format Should You Use?",
      description:
        "JPG vs PNG explained: file size, quality, transparency and the best format for photos, logos, screenshots and websites.",
      primaryKeyword: "jpg vs png",
      secondaryKeywords: ["png vs jpg", "difference between jpg and png"],
    },
    related: ["/jpg-to-png", "/png-to-jpg", "/image-compressor"],
  },
  {
    path: "/blog/how-to-reduce-pdf-file-size",
    name: "How to Reduce PDF File Size",
    date: "2026-11-14",
    seo: {
      title: "How to Reduce PDF File Size (Free Methods)",
      description:
        "Practical ways to reduce PDF file size for email and online forms: compress images, remove unused data and split large documents.",
      primaryKeyword: "how to reduce pdf file size",
      secondaryKeywords: ["reduce pdf size", "make pdf smaller"],
    },
    related: ["/pdf-compressor", "/image-compressor", "/jpg-to-pdf"],
  },
  {
    path: "/blog/how-to-compress-an-image",
    name: "How to Compress an Image",
    date: "2026-11-14",
    seo: {
      title: "How to Compress an Image Without Losing Quality",
      description:
        "Step-by-step guide to compressing JPG and PNG images: pick the right format, resize first, choose quality and hit a target like 100KB.",
      primaryKeyword: "how to compress an image",
      secondaryKeywords: ["compress image to 100kb", "reduce image size"],
    },
    related: ["/image-compressor", "/image-resizer", "/png-to-jpg"],
  },
  {
    path: "/blog/how-to-remove-image-background",
    name: "How to Remove an Image Background",
    date: "2026-11-14",
    seo: {
      title: "How to Remove the Background from an Image (Free)",
      description:
        "How to remove an image background and make it transparent, plus tips for clean edges on product photos, portraits and logos.",
      primaryKeyword: "how to remove background from image",
      secondaryKeywords: ["make background transparent", "transparent png"],
    },
    related: ["/background-remover", "/image-resizer"],
  },
  {
    path: "/blog/what-is-bmi",
    name: "What Is BMI?",
    date: "2026-11-14",
    seo: {
      title: "What Is BMI? Formula, Categories and Limitations",
      description:
        "What BMI (Body Mass Index) is, how it is calculated, the adult BMI categories, and why it is only a screening measure.",
      primaryKeyword: "what is bmi",
      secondaryKeywords: ["bmi formula", "bmi categories"],
    },
    related: ["/bmi-calculator", "/age-calculator"],
  },
];

export const STATIC_PAGES = [
  {
    path: "/",
    name: "Home",
    seo: {
      title: "Free Online Tools for Images, PDFs & Calculators | Toolora",
      description:
        "Free online tools that work in your browser: compress and resize images, convert JPG, PNG and PDF, get YouTube transcripts, count words and calculate.",
      primaryKeyword: "free online tools",
      secondaryKeywords: ["online tools", "free tools website"],
    },
    priority: 1.0,
  },
  {
    path: "/blog",
    name: "Blog",
    seo: {
      title: "Toolora Blog – Guides for Images, PDFs and Calculations",
      description:
        "Short, practical guides on compressing images, converting files, reducing PDF size and everyday calculations.",
      primaryKeyword: "toolora blog",
      secondaryKeywords: [],
    },
    priority: 0.6,
  },
  {
    path: "/about",
    name: "About",
    seo: {
      title: "About Toolora – Free, Private Online Tools",
      description:
        "Toolora is a collection of free online tools for images, PDFs, text and calculations. Most tools run entirely in your browser.",
      primaryKeyword: "about toolora",
      secondaryKeywords: [],
    },
    priority: 0.3,
  },
  {
    path: "/contact",
    name: "Contact",
    seo: {
      title: "Contact Toolora",
      description: "Contact Toolora with questions, feedback, tool suggestions or bug reports.",
      primaryKeyword: "contact toolora",
      secondaryKeywords: [],
    },
    priority: 0.3,
  },
  {
    path: "/privacy-policy",
    name: "Privacy Policy",
    seo: {
      title: "Privacy Policy | Toolora",
      description: "How Toolora handles your information, files, cookies and advertising when you use our free online image, PDF and calculator tools.",
      primaryKeyword: "toolora privacy policy",
      secondaryKeywords: [],
    },
    priority: 0.2,
  },
  {
    path: "/disclaimer",
    name: "Disclaimer",
    seo: {
      title: "Disclaimer | Toolora",
      description: "Limitations and proper use of Toolora's free online tools, calculators and converters.",
      primaryKeyword: "toolora disclaimer",
      secondaryKeywords: [],
    },
    priority: 0.2,
  },
];

export const ALL_PAGES = [...STATIC_PAGES, ...TOOLS, ...BLOG_POSTS];

export function findPage(path) {
  const clean = path === "/" ? "/" : path.replace(/\/+$/, "");
  return ALL_PAGES.find((p) => p.path === clean) || null;
}

export function categoryTitle(id) {
  return CATEGORIES.find((c) => c.id === id)?.title || id;
}

// Is this tool usable in the current build? (e.g. Watermark Remover needs a backend)
export function isToolAvailable(tool, env = import.meta.env) {
  if (!tool.requiresEnv) return true;
  return Boolean(env && env[tool.requiresEnv]);
}
