import type { NexoraDatabase } from './db.ts';

interface SeedCareer {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  targetAudience: string;
  iconKey: string;
  accentColor: string;
  avgDurationWeeks: number;
}

interface SeedSkill {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  relatedSkills: string[];
  careerId: string;
  recommendedProficiency: 1 | 2 | 3;
  priorityWeight: number;
  stageOrder: 1 | 2 | 3 | 4 | 5;
  relevanceNote: string;
  prerequisites: string[];
}

interface SeedResource {
  id: string;
  skillId: string;
  title: string;
  provider: string;
  url: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  resourceType: 'Documentation' | 'Tutorial' | 'Course' | 'Practice' | 'Video';
  description: string;
  licenseOrAccess: string;
  studyChunks: string[];
}

interface SeedProject {
  id: string;
  careerId: string;
  title: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  skillsPracticed: string[];
  expectedOutcome: string;
  prerequisites: string[];
  developmentStages: string[];
  estimatedHours: number;
}

const CAREERS: SeedCareer[] = [
  {
    id: 'career-fullstack',
    slug: 'full-stack-developer',
    name: 'Full-stack Developer',
    tagline: 'Design, build, and deploy modern web applications from database to interface.',
    description:
      'Master browser engineering, strongly typed JavaScript, React and Next.js interfaces, backend APIs, relational SQL databases, version control, and production cloud deployment.',
    targetAudience: 'First-year & undergraduate CS / IT students',
    iconKey: 'fullstack',
    accentColor: '#3B82F6',
    avgDurationWeeks: 20,
  },
  {
    id: 'career-aiml',
    slug: 'ai-ml-engineer',
    name: 'AI/ML Engineer',
    tagline: 'Engineer statistical models, deep neural architectures, and grounded LLM systems.',
    description:
      'Build strong mathematical foundations in linear algebra and statistics, manipulate datasets with Python, NumPy, and Pandas, train and evaluate ML/DL models, and ship LLM-powered systems.',
    targetAudience: 'First-year & undergraduate CS / Data Science / Math students',
    iconKey: 'aiml',
    accentColor: '#06B6D4',
    avgDurationWeeks: 24,
  },
  {
    id: 'career-embedded',
    slug: 'embedded-systems-engineer',
    name: 'Embedded Systems Engineer',
    tagline: 'Program microcontrollers, interface hardware sensors, and build reliable firmware.',
    description:
      'Develop low-level C and Embedded C fluency, understand digital electronics and circuit fundamentals, interface sensors and actuators over UART/SPI/I2C, and debug real hardware prototypes.',
    targetAudience: 'First-year & undergraduate ECE / EEE / Robotics students',
    iconKey: 'embedded',
    accentColor: '#6366F1',
    avgDurationWeeks: 22,
  },
];

const SKILLS: SeedSkill[] = [
  // ================= FULL-STACK DEVELOPER (12 skills) =================
  {
    id: 'skill-fs-prog-fund',
    slug: 'programming-fundamentals',
    name: 'Programming fundamentals',
    category: 'Foundations',
    description: 'Variables, control flow, functions, data structures, problem decomposition, and debugging logic.',
    relatedSkills: ['JavaScript', 'TypeScript', 'Backend development'],
    careerId: 'career-fullstack',
    recommendedProficiency: 3,
    priorityWeight: 10,
    stageOrder: 1,
    relevanceNote: 'Core problem-solving foundation required for every frontend and backend module.',
    prerequisites: [],
  },
  {
    id: 'skill-fs-html',
    slug: 'html',
    name: 'HTML',
    category: 'Web Foundations',
    description: 'Semantic document structure, accessible landmarks, forms, tables, and browser DOM hierarchy.',
    relatedSkills: ['CSS', 'JavaScript', 'React'],
    careerId: 'career-fullstack',
    recommendedProficiency: 3,
    priorityWeight: 8,
    stageOrder: 1,
    relevanceNote: 'Every web interface relies on clean semantic markup and accessible HTML elements.',
    prerequisites: [],
  },
  {
    id: 'skill-fs-css',
    slug: 'css',
    name: 'CSS',
    category: 'Web Foundations',
    description: 'Box model, Flexbox, CSS Grid, responsive breakpoints, typography, and modern utility styling.',
    relatedSkills: ['HTML', 'React', 'Next.js'],
    careerId: 'career-fullstack',
    recommendedProficiency: 2,
    priorityWeight: 8,
    stageOrder: 1,
    relevanceNote: 'Essential for building responsive, legible interfaces across desktop and mobile screens.',
    prerequisites: ['skill-fs-html'],
  },
  {
    id: 'skill-fs-git',
    slug: 'git-and-github',
    name: 'Git and GitHub',
    category: 'Developer Workflow',
    description: 'Branching, merging, pull requests, commit hygiene, resolving merge conflicts, and collaborative workflows.',
    relatedSkills: ['Deployment', 'Backend development'],
    careerId: 'career-fullstack',
    recommendedProficiency: 2,
    priorityWeight: 8,
    stageOrder: 1,
    relevanceNote: 'Standard version control workflow used across engineering teams and open-source projects.',
    prerequisites: [],
  },
  {
    id: 'skill-fs-js',
    slug: 'javascript',
    name: 'JavaScript',
    category: 'Core Language',
    description: 'ES6+ syntax, closures, asynchronous Promises/async-await, DOM events, modules, and array transforms.',
    relatedSkills: ['TypeScript', 'React', 'Backend development'],
    careerId: 'career-fullstack',
    recommendedProficiency: 3,
    priorityWeight: 10,
    stageOrder: 2,
    relevanceNote: 'Primary programming language powering both interactive browser apps and Node.js servers.',
    prerequisites: ['skill-fs-prog-fund', 'skill-fs-html'],
  },
  {
    id: 'skill-fs-ts',
    slug: 'typescript',
    name: 'TypeScript',
    category: 'Core Language',
    description: 'Static type annotations, interfaces, generics, union narrowing, and end-to-end API contract safety.',
    relatedSkills: ['JavaScript', 'React', 'Next.js'],
    careerId: 'career-fullstack',
    recommendedProficiency: 2,
    priorityWeight: 9,
    stageOrder: 2,
    relevanceNote: 'Prevents runtime regressions and enables confident refactoring in production full-stack apps.',
    prerequisites: ['skill-fs-js'],
  },
  {
    id: 'skill-fs-sql',
    slug: 'sql',
    name: 'SQL',
    category: 'Databases',
    description: 'Relational schema modeling, primary/foreign keys, JOIN queries, aggregation, indexing, and transactions.',
    relatedSkills: ['Backend development', 'REST APIs'],
    careerId: 'career-fullstack',
    recommendedProficiency: 2,
    priorityWeight: 9,
    stageOrder: 2,
    relevanceNote: 'Relational databases store structured user records, permissions, and transactional state reliably.',
    prerequisites: ['skill-fs-prog-fund'],
  },
  {
    id: 'skill-fs-react',
    slug: 'react',
    name: 'React',
    category: 'Frontend Engineering',
    description: 'Component composition, state hooks, effects, context, form handling, and performance optimization.',
    relatedSkills: ['TypeScript', 'Next.js', 'CSS'],
    careerId: 'career-fullstack',
    recommendedProficiency: 3,
    priorityWeight: 9,
    stageOrder: 3,
    relevanceNote: 'Dominant UI library for building stateful, maintainable single-page and server-rendered apps.',
    prerequisites: ['skill-fs-js', 'skill-fs-css'],
  },
  {
    id: 'skill-fs-backend',
    slug: 'backend-development',
    name: 'Backend development',
    category: 'Server Engineering',
    description: 'HTTP servers, middleware pipelines, authentication sessions, password hashing, validation, and error handling.',
    relatedSkills: ['REST APIs', 'SQL', 'Deployment'],
    careerId: 'career-fullstack',
    recommendedProficiency: 2,
    priorityWeight: 9,
    stageOrder: 3,
    relevanceNote: 'Enforces business logic, security boundaries, and persistent data operations on the server.',
    prerequisites: ['skill-fs-js', 'skill-fs-sql'],
  },
  {
    id: 'skill-fs-rest',
    slug: 'rest-apis',
    name: 'REST APIs',
    category: 'Server Engineering',
    description: 'Resource-oriented endpoints, HTTP status codes, JSON payload validation, pagination, and auth headers.',
    relatedSkills: ['Backend development', 'Next.js', 'TypeScript'],
    careerId: 'career-fullstack',
    recommendedProficiency: 3,
    priorityWeight: 9,
    stageOrder: 3,
    relevanceNote: 'Connects frontend interfaces with backend services through predictable, testable HTTP contracts.',
    prerequisites: ['skill-fs-backend'],
  },
  {
    id: 'skill-fs-nextjs',
    slug: 'nextjs',
    name: 'Next.js',
    category: 'Full-Stack Framework',
    description: 'App Router layouts, Server and Client Components, route handlers, caching, and metadata optimization.',
    relatedSkills: ['React', 'TypeScript', 'Deployment'],
    careerId: 'career-fullstack',
    recommendedProficiency: 2,
    priorityWeight: 8,
    stageOrder: 4,
    relevanceNote: 'Unifies React UI rendering with server-side API routes and production routing conventions.',
    prerequisites: ['skill-fs-react', 'skill-fs-ts', 'skill-fs-rest'],
  },
  {
    id: 'skill-fs-deploy',
    slug: 'deployment',
    name: 'Deployment',
    category: 'Production & DevOps',
    description: 'Environment variables, build pipelines, CI/CD checks, cloud hosting, logging, and production troubleshooting.',
    relatedSkills: ['Git and GitHub', 'Next.js', 'Backend development'],
    careerId: 'career-fullstack',
    recommendedProficiency: 2,
    priorityWeight: 7,
    stageOrder: 5,
    relevanceNote: 'Turns local prototypes into reliable, publicly accessible web applications for portfolios and users.',
    prerequisites: ['skill-fs-git', 'skill-fs-nextjs'],
  },

  // ================= AI/ML ENGINEER (11 skills) =================
  {
    id: 'skill-ai-python',
    slug: 'python',
    name: 'Python',
    category: 'Core Language',
    description: 'Pythonic syntax, data structures, virtual environments, list comprehensions, OOP, and scientific packages.',
    relatedSkills: ['NumPy', 'Pandas', 'Machine learning fundamentals'],
    careerId: 'career-aiml',
    recommendedProficiency: 3,
    priorityWeight: 10,
    stageOrder: 1,
    relevanceNote: 'Primary language across data engineering, model training, evaluation, and AI inference.',
    prerequisites: [],
  },
  {
    id: 'skill-ai-math',
    slug: 'mathematics-fundamentals',
    name: 'Mathematics fundamentals',
    category: 'Foundations',
    description: 'Vectors, matrices, dot products, derivatives, chain rule, and gradient descent optimization intuition.',
    relatedSkills: ['Statistics', 'Deep learning fundamentals', 'NumPy'],
    careerId: 'career-aiml',
    recommendedProficiency: 2,
    priorityWeight: 9,
    stageOrder: 1,
    relevanceNote: 'Explains how linear models, embeddings, and neural network backpropagation actually learn.',
    prerequisites: [],
  },
  {
    id: 'skill-ai-stats',
    slug: 'statistics',
    name: 'Statistics',
    category: 'Foundations',
    description: 'Probability distributions, Bayes theorem, variance, hypothesis testing, correlation, and sampling bias.',
    relatedSkills: ['Mathematics fundamentals', 'Data analysis', 'Model evaluation'],
    careerId: 'career-aiml',
    recommendedProficiency: 2,
    priorityWeight: 9,
    stageOrder: 1,
    relevanceNote: 'Essential for interpreting noisy datasets, confidence intervals, and model generalization.',
    prerequisites: ['skill-ai-math'],
  },
  {
    id: 'skill-ai-numpy',
    slug: 'numpy',
    name: 'NumPy',
    category: 'Data Stack',
    description: 'N-dimensional arrays, broadcasting, vectorized linear algebra, slicing, and memory-efficient computation.',
    relatedSkills: ['Python', 'Pandas', 'Deep learning fundamentals'],
    careerId: 'career-aiml',
    recommendedProficiency: 2,
    priorityWeight: 8,
    stageOrder: 2,
    relevanceNote: 'Forms the numerical array foundation underneath Pandas, Scikit-learn, and PyTorch tensors.',
    prerequisites: ['skill-ai-python', 'skill-ai-math'],
  },
  {
    id: 'skill-ai-pandas',
    slug: 'pandas',
    name: 'Pandas',
    category: 'Data Stack',
    description: 'DataFrames, missing value cleaning, groupby aggregations, joins, time-series indexing, and feature prep.',
    relatedSkills: ['NumPy', 'Data analysis', 'Machine learning fundamentals'],
    careerId: 'career-aiml',
    recommendedProficiency: 3,
    priorityWeight: 9,
    stageOrder: 2,
    relevanceNote: 'Core tool for loading, cleaning, and transforming tabular datasets before modeling.',
    prerequisites: ['skill-ai-python', 'skill-ai-numpy'],
  },
  {
    id: 'skill-ai-data-analysis',
    slug: 'data-analysis',
    name: 'Data analysis',
    category: 'Data Engineering',
    description: 'Exploratory data analysis, outlier detection, feature distributions, visualization, and data quality audits.',
    relatedSkills: ['Pandas', 'Statistics', 'Machine learning fundamentals'],
    careerId: 'career-aiml',
    recommendedProficiency: 2,
    priorityWeight: 8,
    stageOrder: 2,
    relevanceNote: 'High-performing models depend on understanding dataset flaws, leakage, and signal quality.',
    prerequisites: ['skill-ai-stats', 'skill-ai-pandas'],
  },
  {
    id: 'skill-ai-ml-fund',
    slug: 'machine-learning-fundamentals',
    name: 'Machine learning fundamentals',
    category: 'Core ML',
    description: 'Supervised vs unsupervised learning, linear/logistic regression, decision trees, regularization, and pipelines.',
    relatedSkills: ['Model evaluation', 'Pandas', 'Deep learning fundamentals'],
    careerId: 'career-aiml',
    recommendedProficiency: 3,
    priorityWeight: 10,
    stageOrder: 3,
    relevanceNote: 'Establishes core algorithms and experimental discipline required before neural architectures.',
    prerequisites: ['skill-ai-data-analysis', 'skill-ai-numpy'],
  },
  {
    id: 'skill-ai-eval',
    slug: 'model-evaluation',
    name: 'Model evaluation',
    category: 'Core ML',
    description: 'Train/validation/test splits, cross-validation, precision/recall/F1, ROC-AUC, confusion matrices, and error analysis.',
    relatedSkills: ['Machine learning fundamentals', 'Statistics', 'Model deployment'],
    careerId: 'career-aiml',
    recommendedProficiency: 3,
    priorityWeight: 9,
    stageOrder: 3,
    relevanceNote: 'Prevents overfitting and proves whether a model solves the real problem reliably.',
    prerequisites: ['skill-ai-ml-fund', 'skill-ai-stats'],
  },
  {
    id: 'skill-ai-dl-fund',
    slug: 'deep-learning-fundamentals',
    name: 'Deep learning fundamentals',
    category: 'Neural Networks',
    description: 'Perceptrons, activation functions, loss optimization, CNNs, attention mechanisms, and PyTorch training loops.',
    relatedSkills: ['LLM concepts', 'Mathematics fundamentals', 'Machine learning fundamentals'],
    careerId: 'career-aiml',
    recommendedProficiency: 2,
    priorityWeight: 9,
    stageOrder: 4,
    relevanceNote: 'Unlocks modern vision, audio, sequence modeling, and transformer-based AI systems.',
    prerequisites: ['skill-ai-ml-fund', 'skill-ai-math'],
  },
  {
    id: 'skill-ai-llm',
    slug: 'llm-concepts',
    name: 'LLM concepts',
    category: 'Applied AI',
    description: 'Transformers, tokenization, embeddings, retrieval-augmented generation (RAG), structured outputs, and evals.',
    relatedSkills: ['Deep learning fundamentals', 'Model deployment'],
    careerId: 'career-aiml',
    recommendedProficiency: 2,
    priorityWeight: 8,
    stageOrder: 4,
    relevanceNote: 'Bridges foundational neural networks with practical grounded AI engineering workflows.',
    prerequisites: ['skill-ai-dl-fund', 'skill-ai-eval'],
  },
  {
    id: 'skill-ai-deploy',
    slug: 'model-deployment',
    name: 'Model deployment',
    category: 'MLOps & Production',
    description: 'Serving models behind REST APIs, serialization, latency budgets, input validation, and monitoring drift.',
    relatedSkills: ['LLM concepts', 'Model evaluation', 'Python'],
    careerId: 'career-aiml',
    recommendedProficiency: 2,
    priorityWeight: 8,
    stageOrder: 5,
    relevanceNote: 'Transforms notebook experiments into dependable production APIs used by real software.',
    prerequisites: ['skill-ai-eval', 'skill-ai-llm'],
  },

  // ================= EMBEDDED SYSTEMS ENGINEER (11 skills) =================
  {
    id: 'skill-emb-c',
    slug: 'c-programming',
    name: 'C programming',
    category: 'Core Language',
    description: 'Pointers, memory layout, structs, bitwise operators, arrays, header files, and manual memory discipline.',
    relatedSkills: ['Embedded C', 'Microcontrollers', 'Debugging'],
    careerId: 'career-embedded',
    recommendedProficiency: 3,
    priorityWeight: 10,
    stageOrder: 1,
    relevanceNote: 'Industry standard language for deterministic, resource-constrained microcontroller firmware.',
    prerequisites: [],
  },
  {
    id: 'skill-emb-elec',
    slug: 'basic-electrical-concepts',
    name: 'Basic electrical concepts',
    category: 'Hardware Foundations',
    description: 'Ohms law, voltage dividers, current limits, pull-up/pull-down resistors, LEDs, power rails, and multimeter use.',
    relatedSkills: ['Digital electronics', 'Sensors and actuators', 'Interfacing'],
    careerId: 'career-embedded',
    recommendedProficiency: 2,
    priorityWeight: 9,
    stageOrder: 1,
    relevanceNote: 'Protects hardware components and allows reading schematics and datasheets safely.',
    prerequisites: [],
  },
  {
    id: 'skill-emb-digital',
    slug: 'digital-electronics',
    name: 'Digital electronics',
    category: 'Hardware Foundations',
    description: 'Binary/hex arithmetic, logic gates, flip-flops, timing diagrams, ADC/DAC conversion, and PWM signals.',
    relatedSkills: ['Basic electrical concepts', 'Microcontrollers', 'Communication protocols'],
    careerId: 'career-embedded',
    recommendedProficiency: 2,
    priorityWeight: 9,
    stageOrder: 1,
    relevanceNote: 'Explains how microcontrollers represent digital states, clocks, and peripheral signals.',
    prerequisites: ['skill-emb-elec'],
  },
  {
    id: 'skill-emb-arduino',
    slug: 'arduino-fundamentals',
    name: 'Arduino fundamentals',
    category: 'Prototyping',
    description: 'Rapid hardware bring-up, GPIO read/write, analog sampling, serial monitor output, and breadboard testing.',
    relatedSkills: ['Microcontrollers', 'Sensors and actuators', 'C programming'],
    careerId: 'career-embedded',
    recommendedProficiency: 2,
    priorityWeight: 7,
    stageOrder: 2,
    relevanceNote: 'Fastest entry point for first-year students to test real circuits before bare-metal registers.',
    prerequisites: ['skill-emb-c', 'skill-emb-elec'],
  },
  {
    id: 'skill-emb-mcu',
    slug: 'microcontrollers',
    name: 'Microcontrollers',
    category: 'Core Hardware',
    description: 'CPU architecture, flash/SRAM memory maps, GPIO registers, hardware timers, interrupts, and datasheets.',
    relatedSkills: ['Embedded C', 'Digital electronics', 'Interfacing'],
    careerId: 'career-embedded',
    recommendedProficiency: 3,
    priorityWeight: 10,
    stageOrder: 2,
    relevanceNote: 'Core compute unit at the heart of robotics, IoT devices, automotive ECUs, and medical tools.',
    prerequisites: ['skill-emb-c', 'skill-emb-digital'],
  },
  {
    id: 'skill-emb-sensors',
    slug: 'sensors-and-actuators',
    name: 'Sensors and actuators',
    category: 'Hardware Interfacing',
    description: 'Reading temperature, ultrasonic, IMU sensors and driving motors, relays, and servos with safe drivers.',
    relatedSkills: ['Interfacing', 'Arduino fundamentals', 'Basic electrical concepts'],
    careerId: 'career-embedded',
    recommendedProficiency: 2,
    priorityWeight: 8,
    stageOrder: 2,
    relevanceNote: 'Connects firmware logic to the physical environment through sensing and controlled actuation.',
    prerequisites: ['skill-emb-arduino', 'skill-emb-elec'],
  },
  {
    id: 'skill-emb-c-adv',
    slug: 'embedded-c',
    name: 'Embedded C',
    category: 'Firmware Engineering',
    description: 'Volatile registers, bit-masking macros, interrupt service routines (ISRs), state machines, and non-blocking timers.',
    relatedSkills: ['C programming', 'Microcontrollers', 'Debugging'],
    careerId: 'career-embedded',
    recommendedProficiency: 3,
    priorityWeight: 10,
    stageOrder: 3,
    relevanceNote: 'Differentiates hobby sketches from deterministic, production-grade embedded firmware.',
    prerequisites: ['skill-emb-c', 'skill-emb-mcu'],
  },
  {
    id: 'skill-emb-comms',
    slug: 'communication-protocols',
    name: 'Communication protocols',
    category: 'Firmware Engineering',
    description: 'UART serial framing, SPI full-duplex buses, I2C addressing and pull-ups, baud rates, and packet checksums.',
    relatedSkills: ['Interfacing', 'Embedded C', 'Debugging'],
    careerId: 'career-embedded',
    recommendedProficiency: 3,
    priorityWeight: 9,
    stageOrder: 3,
    relevanceNote: 'Allows microcontrollers to exchange reliable telemetry with sensors, displays, and host PCs.',
    prerequisites: ['skill-emb-mcu', 'skill-emb-digital'],
  },
  {
    id: 'skill-emb-interfacing',
    slug: 'interfacing',
    name: 'Interfacing',
    category: 'System Integration',
    description: 'Writing modular hardware drivers from datasheets, level shifting, debouncing, and signal conditioning.',
    relatedSkills: ['Sensors and actuators', 'Communication protocols', 'Embedded project development'],
    careerId: 'career-embedded',
    recommendedProficiency: 2,
    priorityWeight: 8,
    stageOrder: 4,
    relevanceNote: 'Turns standalone chips and breakout boards into cohesive multi-peripheral hardware systems.',
    prerequisites: ['skill-emb-sensors', 'skill-emb-comms', 'skill-emb-c-adv'],
  },
  {
    id: 'skill-emb-debug',
    slug: 'debugging',
    name: 'Debugging',
    category: 'Verification & Testing',
    description: 'Serial trace logging, hardware breakpoints (SWD/JTAG), logic analyzer bus decoding, and oscilloscope checks.',
    relatedSkills: ['Embedded C', 'Communication protocols', 'Embedded project development'],
    careerId: 'career-embedded',
    recommendedProficiency: 2,
    priorityWeight: 9,
    stageOrder: 4,
    relevanceNote: 'Hardware-software bugs require methodical signal inspection rather than guesswork.',
    prerequisites: ['skill-emb-c-adv', 'skill-emb-comms'],
  },
  {
    id: 'skill-emb-proj',
    slug: 'embedded-project-development',
    name: 'Embedded project development',
    category: 'Capstone & Production',
    description: 'End-to-end hardware architecture, bill of materials, modular firmware layout, reliability testing, and documentation.',
    relatedSkills: ['Interfacing', 'Debugging', 'Embedded C'],
    careerId: 'career-embedded',
    recommendedProficiency: 2,
    priorityWeight: 8,
    stageOrder: 5,
    relevanceNote: 'Demonstrates job-ready engineering rigor by shipping a documented, tested physical prototype.',
    prerequisites: ['skill-emb-interfacing', 'skill-emb-debug'],
  },
];

const RESOURCES: SeedResource[] = [
  // Full-stack curated verified resources
  {
    id: 'res-fs-prog-1',
    skillId: 'skill-fs-prog-fund',
    title: 'CS50x: Introduction to Computer Science',
    provider: 'Harvard University (edX / CS50)',
    url: 'https://cs50.harvard.edu/x/',
    topic: 'Algorithms, logic, memory, and software problem solving',
    difficulty: 'Beginner',
    resourceType: 'Course',
    description: 'Structured university course teaching computational thinking, decomposition, data structures, and clean problem solving.',
    licenseOrAccess: 'Free OpenCourseWare',
    studyChunks: [
      'Programming fundamentals begin with breaking ambiguous problems into deterministic steps using variables, conditionals, loops, and functions. Mastering trace tables and debugging small programs builds the mental model needed for JavaScript, Python, and C.',
      'Arrays, hash tables, and basic Big-O complexity help first-year students choose clear data representations before writing application frameworks.',
    ],
  },
  {
    id: 'res-fs-html-1',
    skillId: 'skill-fs-html',
    title: 'MDN Web Docs — Structuring the Web with HTML',
    provider: 'Mozilla Developer Network',
    url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content',
    topic: 'Semantic HTML5 elements, forms, and accessibility landmarks',
    difficulty: 'Beginner',
    resourceType: 'Documentation',
    description: 'Authoritative guide covering semantic tags, headings, accessible forms, links, and valid document structure.',
    licenseOrAccess: 'CC-BY-SA Open Documentation',
    studyChunks: [
      'Semantic HTML elements such as header, nav, main, section, article, and footer give screen readers and browsers explicit structural meaning rather than relying on generic div containers.',
      'Accessible HTML forms pair every input with an explicit label element, clear input types, and keyboard-focusable controls.',
    ],
  },
  {
    id: 'res-fs-css-1',
    skillId: 'skill-fs-css',
    title: 'MDN Web Docs — CSS Layout (Flexbox & Grid)',
    provider: 'Mozilla Developer Network',
    url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout',
    topic: 'Responsive layouts with Flexbox, CSS Grid, and media queries',
    difficulty: 'Beginner',
    resourceType: 'Documentation',
    description: 'Official tutorial series explaining normal document flow, Flexbox alignment, two-dimensional CSS Grid, and mobile-first responsive rules.',
    licenseOrAccess: 'CC-BY-SA Open Documentation',
    studyChunks: [
      'CSS Flexbox excels at single-axis alignment for navigation bars, toolbars, and form rows, while CSS Grid controls two-dimensional page templates and responsive dashboard cards.',
      'Using mobile-first breakpoints and consistent spacing scales prevents horizontal overflow and broken typography on tablets and phones.',
    ],
  },
  {
    id: 'res-fs-git-1',
    skillId: 'skill-fs-git',
    title: 'Pro Git Book (Official Git Documentation)',
    provider: 'Git SCM',
    url: 'https://git-scm.com/book/en/v2',
    topic: 'Branching, merging, pull requests, and version history',
    difficulty: 'Beginner',
    resourceType: 'Documentation',
    description: 'The complete official Git manual covering snapshots, branching workflows, remote repositories, and conflict resolution.',
    licenseOrAccess: 'Open Source Book (CC BY-NC-SA)',
    studyChunks: [
      'Git tracks project history as lightweight snapshots. Creating feature branches isolates work-in-progress code so the main branch stays deployable.',
      'Writing atomic commits with descriptive messages and reviewing diffs before pushing to GitHub makes debugging and team collaboration predictable.',
    ],
  },
  {
    id: 'res-fs-js-1',
    skillId: 'skill-fs-js',
    title: 'JavaScript.info — The Modern JavaScript Tutorial',
    provider: 'JavaScript.info',
    url: 'https://javascript.info/',
    topic: 'Modern ES6+ JavaScript, closures, DOM, and async/await',
    difficulty: 'Beginner',
    resourceType: 'Tutorial',
    description: 'Deep, structured guide from basic syntax and prototypes to Promises, fetch networking, and browser DOM manipulation.',
    licenseOrAccess: 'Free Online Tutorial',
    studyChunks: [
      'Modern JavaScript relies on block-scoped const/let bindings, pure array transformations (map, filter, reduce), closures, and ES modules.',
      'Asynchronous JavaScript uses Promises and async/await to call HTTP APIs without blocking the browser event loop; always wrap awaited network requests in try/catch error handlers.',
    ],
  },
  {
    id: 'res-fs-js-2',
    skillId: 'skill-fs-js',
    title: 'Exercism — JavaScript Track',
    provider: 'Exercism',
    url: 'https://exercism.org/tracks/javascript',
    topic: 'Hands-on JavaScript coding drills and test-driven exercises',
    difficulty: 'Intermediate',
    resourceType: 'Practice',
    description: 'Interactive coding exercises with automated test suites to strengthen fluency in functions, objects, and async logic.',
    licenseOrAccess: 'Free Open Platform',
    studyChunks: [
      'Practicing unit-tested JavaScript katas builds speed in edge-case handling, string parsing, immutability, and clean function decomposition.',
    ],
  },
  {
    id: 'res-fs-ts-1',
    skillId: 'skill-fs-ts',
    title: 'The TypeScript Handbook',
    provider: 'Microsoft TypeScript Team',
    url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
    topic: 'Static types, interfaces, unions, narrowing, and generics',
    difficulty: 'Intermediate',
    resourceType: 'Documentation',
    description: 'Official TypeScript handbook explaining structural typing, type narrowing, generic utility types, and compiler strict mode.',
    licenseOrAccess: 'Official Free Documentation',
    studyChunks: [
      'TypeScript catches null-reference bugs, misspelled object properties, and mismatched API payloads at compile time before code reaches production.',
      'Discriminated unions and generic interfaces allow full-stack developers to share identical request and response types between frontend components and server routes.',
    ],
  },
  {
    id: 'res-fs-sql-1',
    skillId: 'skill-fs-sql',
    title: 'PostgreSQL Official Tutorial & SQLBolt Practice',
    provider: 'PostgreSQL Global Development Group',
    url: 'https://www.postgresql.org/docs/current/tutorial.html',
    topic: 'Relational modeling, JOINs, indexes, and constraints',
    difficulty: 'Beginner',
    resourceType: 'Documentation',
    description: 'Foundational guide to creating normalized relational tables, writing JOIN queries, enforcing foreign keys, and optimizing queries.',
    licenseOrAccess: 'Open Source Documentation',
    studyChunks: [
      'Relational database design separates entities into normalized tables connected by primary and foreign keys so updates never leave orphaned or duplicated records.',
      'Parameterized SQL queries separate query structure from user input, eliminating SQL injection vulnerabilities while improving query plan reuse.',
    ],
  },
  {
    id: 'res-fs-react-1',
    skillId: 'skill-fs-react',
    title: 'React Official Documentation — Learn React',
    provider: 'Meta / React Team',
    url: 'https://react.dev/learn',
    topic: 'Thinking in React, state management, hooks, and interactive UIs',
    difficulty: 'Intermediate',
    resourceType: 'Documentation',
    description: 'Interactive official documentation covering component trees, unidirectional data flow, state updates, effects, and custom hooks.',
    licenseOrAccess: 'Official Free Documentation',
    studyChunks: [
      'React models UI as a pure function of state and props. Keep state minimal, derive computed values during render rather than duplicating them in useEffect, and lift shared state to the closest common parent.',
      'Custom hooks encapsulate reusable data fetching, authentication state, and form validation cleanly outside presentation components.',
    ],
  },
  {
    id: 'res-fs-backend-1',
    skillId: 'skill-fs-backend',
    title: 'Node.js Official Learn Guides',
    provider: 'OpenJS Foundation (Node.js)',
    url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs',
    topic: 'Server runtime, async I/O, environment variables, and security',
    difficulty: 'Intermediate',
    resourceType: 'Documentation',
    description: 'Official Node.js guides covering event loop architecture, HTTP handling, environment configuration, and secure server practices.',
    licenseOrAccess: 'Official Free Documentation',
    studyChunks: [
      'Backend servers act as the security boundary for an application: they verify authentication tokens, validate incoming request schemas, enforce per-user ownership checks, and protect secret API keys in environment variables.',
    ],
  },
  {
    id: 'res-fs-rest-1',
    skillId: 'skill-fs-rest',
    title: 'MDN Web Docs — HTTP Overview & Status Codes',
    provider: 'Mozilla Developer Network',
    url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
    topic: 'RESTful resource design, HTTP methods, headers, and status codes',
    difficulty: 'Intermediate',
    resourceType: 'Documentation',
    description: 'Complete reference to HTTP verbs (GET, POST, PUT, PATCH, DELETE), authentication headers, CORS, and semantic status responses.',
    licenseOrAccess: 'CC-BY-SA Open Documentation',
    studyChunks: [
      'Well-designed REST APIs map URLs to nouns, use HTTP methods semantically, validate payloads with schema libraries such as Zod, and return accurate 2xx, 4xx, and 5xx JSON error responses.',
    ],
  },
  {
    id: 'res-fs-nextjs-1',
    skillId: 'skill-fs-nextjs',
    title: 'Next.js Official Learn — App Router Course',
    provider: 'Vercel / Next.js Team',
    url: 'https://nextjs.org/learn',
    topic: 'App Router, Server Components, Route Handlers, and Data Fetching',
    difficulty: 'Intermediate',
    resourceType: 'Course',
    description: 'Hands-on official full-stack course building a database-backed dashboard with authentication, routing, and streaming.',
    licenseOrAccess: 'Free Official Course',
    studyChunks: [
      'Next.js App Router organizes layouts, nested pages, and backend Route Handlers within a unified TypeScript repository, allowing server-side database queries and clean client interactivity.',
    ],
  },
  {
    id: 'res-fs-deploy-1',
    skillId: 'skill-fs-deploy',
    title: 'Vercel & GitHub Deployment Documentation',
    provider: 'Vercel',
    url: 'https://vercel.com/docs/deployments/overview',
    topic: 'Production builds, preview deployments, env secrets, and CI checks',
    difficulty: 'Intermediate',
    resourceType: 'Documentation',
    description: 'Guide to connecting GitHub repositories, configuring server-only environment secrets, running typechecks, and shipping zero-downtime releases.',
    licenseOrAccess: 'Official Free Documentation',
    studyChunks: [
      'Reliable deployment workflows run automated TypeScript type-checking, unit tests, and production builds on every pull request while injecting API keys strictly through host secret managers rather than committed .env files.',
    ],
  },

  // AI/ML curated verified resources
  {
    id: 'res-ai-python-1',
    skillId: 'skill-ai-python',
    title: 'The Official Python Tutorial',
    provider: 'Python Software Foundation',
    url: 'https://docs.python.org/3/tutorial/',
    topic: 'Core Python data structures, modules, functions, and virtualenvs',
    difficulty: 'Beginner',
    resourceType: 'Documentation',
    description: 'Authoritative language introduction covering lists, dictionaries, comprehensions, classes, exceptions, and standard library modules.',
    licenseOrAccess: 'PSF Open Documentation',
    studyChunks: [
      'Strong Python fluency for ML engineering means writing clean functions, using virtual environments, understanding mutability in lists and dicts, and profiling bottlenecks before scaling data pipelines.',
    ],
  },
  {
    id: 'res-ai-math-1',
    skillId: 'skill-ai-math',
    title: '3Blue1Brown — Essence of Linear Algebra & Calculus',
    provider: '3Blue1Brown',
    url: 'https://www.3blue1brown.com/topics/linear-algebra',
    topic: 'Visual intuition for vectors, matrices, eigenvalues, and gradients',
    difficulty: 'Beginner',
    resourceType: 'Video',
    description: 'Verified visual mathematics series building geometric intuition for matrix transformations, dot products, and partial derivatives.',
    licenseOrAccess: 'Free Educational Series',
    studyChunks: [
      'Linear algebra gives machine learning its geometric vocabulary: embeddings represent concepts as vectors, cosine similarity measures directional alignment, and matrix multiplication transforms feature spaces across neural layers.',
    ],
  },
  {
    id: 'res-ai-stats-1',
    skillId: 'skill-ai-stats',
    title: 'Khan Academy — Statistics and Probability',
    provider: 'Khan Academy',
    url: 'https://www.khanacademy.org/math/statistics-probability',
    topic: 'Distributions, conditional probability, Bayes rule, and inference',
    difficulty: 'Beginner',
    resourceType: 'Course',
    description: 'Interactive exercises covering descriptive statistics, normal distributions, sampling bias, confidence intervals, and hypothesis tests.',
    licenseOrAccess: 'Free Non-Profit Course',
    studyChunks: [
      'Probability and statistics enable ML engineers to quantify uncertainty, detect class imbalance, avoid data leakage between train and test splits, and validate whether metric improvements are statistically meaningful.',
    ],
  },
  {
    id: 'res-ai-numpy-1',
    skillId: 'skill-ai-numpy',
    title: 'NumPy Official Quickstart & Absolute Beginners Guide',
    provider: 'NumPy Developers',
    url: 'https://numpy.org/doc/stable/user/absolute_beginners.html',
    topic: 'Vectorized arrays, shapes, broadcasting, and matrix operations',
    difficulty: 'Beginner',
    resourceType: 'Documentation',
    description: 'Official introduction to ndarray creation, indexing, reshaping, broadcasting rules, and vectorized math operations.',
    licenseOrAccess: 'BSD Open Documentation',
    studyChunks: [
      'Replacing Python for-loops with vectorized NumPy array operations speeds up numerical workloads by orders of magnitude and directly mirrors PyTorch tensor dimensions and broadcasting semantics.',
    ],
  },
  {
    id: 'res-ai-pandas-1',
    skillId: 'skill-ai-pandas',
    title: 'Pandas Official User Guide — 10 Minutes to Pandas',
    provider: 'PyData / Pandas Team',
    url: 'https://pandas.pydata.org/docs/user_guide/10min.html',
    topic: 'DataFrame filtering, missing data handling, merges, and groupby',
    difficulty: 'Beginner',
    resourceType: 'Documentation',
    description: 'Practical reference for loading CSV/JSON datasets, handling null values, merging tables, and engineering tabular features.',
    licenseOrAccess: 'BSD Open Documentation',
    studyChunks: [
      'Pandas DataFrames streamline real-world dataset preparation: auditing missing percentages, normalizing schemas, aggregating group statistics, and exporting clean feature matrices for model training.',
    ],
  },
  {
    id: 'res-ai-data-1',
    skillId: 'skill-ai-data-analysis',
    title: 'Kaggle Learn — Data Cleaning & Exploratory Analysis',
    provider: 'Kaggle',
    url: 'https://www.kaggle.com/learn/data-cleaning',
    topic: 'Handling missing values, scaling, encoding, and outlier analysis',
    difficulty: 'Beginner',
    resourceType: 'Practice',
    description: 'Hands-on notebook micro-course practicing real dataset auditing, scaling, date parsing, and feature exploration.',
    licenseOrAccess: 'Free Interactive Platform',
    studyChunks: [
      'Exploratory data analysis reveals skewed distributions, duplicate keys, target leakage, and noisy labels before a single model is trained.',
    ],
  },
  {
    id: 'res-ai-ml-1',
    skillId: 'skill-ai-ml-fund',
    title: 'Scikit-Learn Official User Guide',
    provider: 'Scikit-Learn Developers',
    url: 'https://scikit-learn.org/stable/user_guide.html',
    topic: 'Regression, classification, clustering, preprocessing pipelines',
    difficulty: 'Intermediate',
    resourceType: 'Documentation',
    description: 'Comprehensive guide to classical machine learning algorithms, scikit-learn Pipelines, and hyperparameter tuning.',
    licenseOrAccess: 'BSD Open Documentation',
    studyChunks: [
      'Start every ML problem with a clean baseline inside a scikit-learn Pipeline so preprocessing scalers fit strictly on training folds and never leak validation statistics.',
    ],
  },
  {
    id: 'res-ai-eval-1',
    skillId: 'skill-ai-eval',
    title: 'Scikit-Learn — Model Evaluation & Cross-Validation Guide',
    provider: 'Scikit-Learn Developers',
    url: 'https://scikit-learn.org/stable/modules/model_evaluation.html',
    topic: 'Cross-validation, precision/recall, F1, ROC-AUC, and calibration',
    difficulty: 'Intermediate',
    resourceType: 'Documentation',
    description: 'Detailed guide to selecting task-appropriate metrics, stratified k-fold validation, and diagnosing bias versus variance.',
    licenseOrAccess: 'BSD Open Documentation',
    studyChunks: [
      'Accuracy alone misleads on imbalanced datasets. Precision, recall, F1-score, and ROC-AUC expose false-positive vs false-negative trade-offs, while k-fold cross-validation measures generalization stability.',
    ],
  },
  {
    id: 'res-ai-dl-1',
    skillId: 'skill-ai-dl-fund',
    title: 'PyTorch Official Tutorials — Learn the Basics',
    provider: 'PyTorch Foundation',
    url: 'https://pytorch.org/tutorials/beginner/basics/intro.html',
    topic: 'Tensors, autograd, neural network modules, and training loops',
    difficulty: 'Intermediate',
    resourceType: 'Tutorial',
    description: 'Step-by-step official PyTorch curriculum covering Dataset/DataLoader pipelines, nn.Module design, loss functions, and optimization.',
    licenseOrAccess: 'Open Source Tutorials',
    studyChunks: [
      'Deep learning training loops follow five explicit phases: forward pass prediction, loss calculation, zeroing previous gradients, backward autograd pass, and optimizer parameter step.',
    ],
  },
  {
    id: 'res-ai-llm-1',
    skillId: 'skill-ai-llm',
    title: 'Hugging Face NLP & LLM Course',
    provider: 'Hugging Face',
    url: 'https://huggingface.co/learn/llm-course/chapter1/1',
    topic: 'Transformers, embeddings, semantic search, RAG, and evaluation',
    difficulty: 'Intermediate',
    resourceType: 'Course',
    description: 'Open technical course explaining transformer attention, vector embeddings, retrieval-augmented generation, and model evaluation.',
    licenseOrAccess: 'Free Open Course',
    studyChunks: [
      'Retrieval-Augmented Generation (RAG) grounds LLM outputs by chunking trusted documents, embedding chunks into vector space, retrieving top semantic matches, and instructing the model to cite only verified context.',
    ],
  },
  {
    id: 'res-ai-deploy-1',
    skillId: 'skill-ai-deploy',
    title: 'FastAPI Official Tutorial — Serving ML APIs',
    provider: 'FastAPI',
    url: 'https://fastapi.tiangolo.com/tutorial/',
    topic: 'Typed inference endpoints, Pydantic validation, and latency safety',
    difficulty: 'Intermediate',
    resourceType: 'Documentation',
    description: 'Modern Python API guide for packaging trained models and RAG pipelines behind validated, documented HTTP endpoints.',
    licenseOrAccess: 'MIT Open Documentation',
    studyChunks: [
      'Deploying AI models safely requires schema validation on inputs, bounded request timeouts, rate limiting on expensive inference routes, and clear fallback behavior when upstream services fail.',
    ],
  },

  // Embedded Systems curated verified resources
  {
    id: 'res-emb-c-1',
    skillId: 'skill-emb-c',
    title: 'Beej’s Guide to C Programming',
    provider: 'Brian "Beej" Hall',
    url: 'https://beej.us/guide/bgc/',
    topic: 'Pointers, structs, bitwise operators, memory model, and compilation',
    difficulty: 'Beginner',
    resourceType: 'Tutorial',
    description: 'Clear, modern C programming reference covering pointers, arrays, structs, bit manipulation, and safe memory practices.',
    licenseOrAccess: 'CC-BY-NC-ND Free Guide',
    studyChunks: [
      'Mastering C pointers, fixed-width integers (uint8_t, uint32_t), structs, and bitwise masks (AND, OR, XOR, shifts) is mandatory before manipulating microcontroller hardware registers.',
    ],
  },
  {
    id: 'res-emb-elec-1',
    skillId: 'skill-emb-elec',
    title: 'All About Circuits — Direct Current Textbook',
    provider: 'All About Circuits',
    url: 'https://www.allaboutcircuits.com/textbook/direct-current/',
    topic: 'Ohms law, Kirchhoff laws, resistors, power, and voltage dividers',
    difficulty: 'Beginner',
    resourceType: 'Tutorial',
    description: 'Open electrical engineering textbook introducing voltage, current, resistance, circuit safety, and component calculations.',
    licenseOrAccess: 'Free Educational Textbook',
    studyChunks: [
      'Every embedded engineer calculates current-limiting resistor values with Ohms law (V = I * R), uses pull-up or pull-down resistors to avoid floating inputs, and checks voltage rail compatibility before wiring sensors.',
    ],
  },
  {
    id: 'res-emb-digital-1',
    skillId: 'skill-emb-digital',
    title: 'All About Circuits — Digital Electronics Textbook',
    provider: 'All About Circuits',
    url: 'https://www.allaboutcircuits.com/textbook/digital/',
    topic: 'Boolean logic, binary/hex, flip-flops, counters, and ADC/PWM',
    difficulty: 'Beginner',
    resourceType: 'Tutorial',
    description: 'Structured guide to binary representation, combinational logic, sequential circuits, clock signals, and digital-analog conversion.',
    licenseOrAccess: 'Free Educational Textbook',
    studyChunks: [
      'Digital systems interpret voltage thresholds as logic HIGH and LOW states; hexadecimal notation maps cleanly to 4-bit nibbles when inspecting microcontroller register bitfields.',
    ],
  },
  {
    id: 'res-emb-arduino-1',
    skillId: 'skill-emb-arduino',
    title: 'Arduino Official Documentation — Built-In Examples',
    provider: 'Arduino',
    url: 'https://docs.arduino.cc/built-in-examples/',
    topic: 'Digital I/O, analog read, PWM, and serial debugging basics',
    difficulty: 'Beginner',
    resourceType: 'Documentation',
    description: 'Verified beginner hardware sketches demonstrating safe wiring, button debouncing, analog sensors, and serial monitoring.',
    licenseOrAccess: 'CC-BY-SA Official Docs',
    studyChunks: [
      'Prototyping with Arduino verifies physical wiring quickly; transitioning from blocking delay() calls to millis()-based non-blocking timers is the crucial bridge toward real embedded firmware.',
    ],
  },
  {
    id: 'res-emb-mcu-1',
    skillId: 'skill-emb-mcu',
    title: 'ARM Cortex-M & Microcontroller Architecture Guides',
    provider: 'Arm Developer Documentation',
    url: 'https://developer.arm.com/documentation',
    topic: 'Memory maps, GPIO peripherals, timers, NVIC interrupts, and datasheets',
    difficulty: 'Intermediate',
    resourceType: 'Documentation',
    description: 'Official technical architecture reference covering microcontroller cores, peripheral register maps, and interrupt handling.',
    licenseOrAccess: 'Official Technical Docs',
    studyChunks: [
      'Microcontrollers combine CPU core, Flash program memory, SRAM, and memory-mapped peripherals (GPIO, Timers, ADC, UART) on a single chip configured by reading and writing register addresses specified in the datasheet.',
    ],
  },
  {
    id: 'res-emb-sensors-1',
    skillId: 'skill-emb-sensors',
    title: 'SparkFun Learn — Sensors, Motors & Actuators',
    provider: 'SparkFun Electronics',
    url: 'https://learn.sparkfun.com/tutorials',
    topic: 'Reading analog/digital sensors and driving motors with MOSFETs/H-bridges',
    difficulty: 'Beginner',
    resourceType: 'Tutorial',
    description: 'Practical hardware tutorials explaining sensor calibration, flyback diodes, motor driver ICs, and external power isolation.',
    licenseOrAccess: 'CC-BY-SA Hardware Guides',
    studyChunks: [
      'Microcontroller GPIO pins supply only milliamps of current; actuators like DC motors, relays, and solenoids must be driven through transistors, MOSFETs, or dedicated H-bridge driver ICs with flyback protection.',
    ],
  },
  {
    id: 'res-emb-c-adv-1',
    skillId: 'skill-emb-c-adv',
    title: 'Embedded Artistry — Embedded C & Firmware Foundations',
    provider: 'Embedded Artistry',
    url: 'https://embeddedartistry.com/beginners/',
    topic: 'Volatile keyword, ISRs, finite state machines, and deterministic firmware',
    difficulty: 'Intermediate',
    resourceType: 'Tutorial',
    description: 'Engineering-focused embedded firmware articles on register access, modular driver structure, and safe interrupt design.',
    licenseOrAccess: 'Free Technical Articles',
    studyChunks: [
      'Embedded C uses the volatile qualifier so the compiler never optimizes away reads of hardware registers or flags updated inside Interrupt Service Routines (ISRs). Keep ISRs short and process work in the main state machine.',
    ],
  },
  {
    id: 'res-emb-comms-1',
    skillId: 'skill-emb-comms',
    title: 'SparkFun Learn — Serial Communication (UART, SPI, I2C)',
    provider: 'SparkFun Electronics',
    url: 'https://learn.sparkfun.com/tutorials/serial-communication',
    topic: 'Asynchronous UART, high-speed SPI, and multi-device I2C buses',
    difficulty: 'Intermediate',
    resourceType: 'Tutorial',
    description: 'Clear engineering comparison of UART framing, SPI clock polarity/chip-select lines, and I2C open-drain addressing.',
    licenseOrAccess: 'CC-BY-SA Hardware Guides',
    studyChunks: [
      'UART uses two lines (TX/RX) with an agreed baud rate for point-to-point links; SPI achieves high-speed full-duplex transfers with a shared clock and per-device chip select; I2C connects multiple addressed sensors over two pull-up lines (SDA/SCL).',
    ],
  },
  {
    id: 'res-emb-interfacing-1',
    skillId: 'skill-emb-interfacing',
    title: 'ESP-IDF / STM32 Peripheral Driver Programming Guides',
    provider: 'Espressif Systems',
    url: 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/index.html',
    topic: 'Writing datasheet-driven sensor drivers and HAL abstractions',
    difficulty: 'Intermediate',
    resourceType: 'Documentation',
    description: 'Production peripheral driver references illustrating clean Hardware Abstraction Layers (HAL) for I2C, SPI, ADC, and PWM.',
    licenseOrAccess: 'Official Free Documentation',
    studyChunks: [
      'Clean hardware interfacing isolates register and bus calls behind a driver header file so application code reads physical units (like Celsius or millimeters) rather than raw I2C byte buffers.',
    ],
  },
  {
    id: 'res-emb-debug-1',
    skillId: 'skill-emb-debug',
    title: 'Interrupt by Memfault — Embedded Debugging & Tools',
    provider: 'Memfault Interrupt',
    url: 'https://interrupt.memfault.com/blog/',
    topic: 'GDB/SWD stepping, logic analyzer decoding, and fault diagnostics',
    difficulty: 'Intermediate',
    resourceType: 'Tutorial',
    description: 'Deep firmware engineering guides on systematic debugging, stack overflow analysis, and verifying bus waveforms.',
    licenseOrAccess: 'Free Engineering Blog',
    studyChunks: [
      'Effective embedded debugging starts by verifying power rails with a multimeter, inspecting I2C/SPI packets on a logic analyzer, and using SWD hardware breakpoints to inspect register state without perturbing timing.',
    ],
  },
  {
    id: 'res-emb-proj-1',
    skillId: 'skill-emb-proj',
    title: 'KiCad Official Getting Started & Hardware Documentation',
    provider: 'KiCad Project',
    url: 'https://docs.kicad.org/',
    topic: 'Schematic capture, BOM planning, testing checklists, and documentation',
    difficulty: 'Advanced',
    resourceType: 'Documentation',
    description: 'Official documentation for capturing clear hardware schematics, validating pinouts, and preparing reproducible embedded builds.',
    licenseOrAccess: 'Open Source Documentation',
    studyChunks: [
      'Job-ready embedded projects include a clean block diagram, verified schematic, bill of materials, modular Git-versioned firmware, and documented bench test results showing edge-case behavior.',
    ],
  },
];

const PROJECTS: SeedProject[] = [
  // Full-stack projects (4)
  {
    id: 'proj-fs-1',
    careerId: 'career-fullstack',
    title: 'Responsive Campus Study Planner',
    description: 'Build an accessible, mobile-first course & assignment planner with keyboard shortcuts, deadline filtering, and clean state persistence.',
    difficulty: 'Beginner',
    skillsPracticed: ['HTML', 'CSS', 'JavaScript', 'Git and GitHub'],
    expectedOutcome: 'A deployed interactive planner demonstrating semantic HTML, responsive CSS Grid/Flexbox, and modular ES6 JavaScript.',
    prerequisites: ['Programming fundamentals', 'HTML'],
    developmentStages: [
      'Draft semantic HTML structure and responsive CSS Grid layout',
      'Implement add, edit, filter, and priority sorting in vanilla JavaScript',
      'Add form validation and accessible keyboard navigation',
      'Publish repository with clear README and live deployment',
    ],
    estimatedHours: 10,
  },
  {
    id: 'proj-fs-2',
    careerId: 'career-fullstack',
    title: 'Typed Student Notes & Bookmark REST API',
    description: 'Create a full-stack TypeScript web app backed by a relational SQL database with user authentication, tag filtering, and validated REST endpoints.',
    difficulty: 'Intermediate',
    skillsPracticed: ['TypeScript', 'React', 'Backend development', 'REST APIs', 'SQL'],
    expectedOutcome: 'End-to-end authenticated web application with relational foreign keys, Zod validation, and clean error states.',
    prerequisites: ['JavaScript', 'SQL'],
    developmentStages: [
      'Design normalized users, notes, and tags SQL tables',
      'Build Express/Route Handler REST endpoints with Zod schemas and password hashing',
      'Connect React + TypeScript frontend with optimistic UI updates',
      'Write integration tests for unauthorized access and CRUD endpoints',
    ],
    estimatedHours: 18,
  },
  {
    id: 'proj-fs-3',
    careerId: 'career-fullstack',
    title: 'Next.js College Club Events Portal',
    description: 'Architect a multi-page event discovery and RSVP platform using Next.js App Router, PostgreSQL, role-based organizer controls, and CI deployment.',
    difficulty: 'Intermediate',
    skillsPracticed: ['Next.js', 'React', 'TypeScript', 'SQL', 'Deployment'],
    expectedOutcome: 'Production-deployed multi-role portal with server-validated RSVP capacity limits and automated GitHub preview builds.',
    prerequisites: ['React', 'TypeScript', 'REST APIs'],
    developmentStages: [
      'Structure App Router layouts, public event directory, and organizer dashboard',
      'Implement transactional RSVP capacity checks in SQL',
      'Add server-side input validation and protected organizer routes',
      'Deploy with environment secrets and automated typecheck CI',
    ],
    estimatedHours: 24,
  },
  {
    id: 'proj-fs-4',
    careerId: 'career-fullstack',
    title: 'Real-Time Code Review & Issue Tracker',
    description: 'Ship a miniature engineering issue tracker with kanban workflow transitions, comment threads, SQL search indexing, and full deployment telemetry.',
    difficulty: 'Advanced',
    skillsPracticed: ['Next.js', 'TypeScript', 'Backend development', 'REST APIs', 'SQL', 'Deployment'],
    expectedOutcome: 'Portfolio-grade SaaS engineering tool proving full-stack architecture, security discipline, and production deployment fluency.',
    prerequisites: ['Next.js', 'Backend development', 'SQL'],
    developmentStages: [
      'Model projects, issues, labels, and audit history in relational SQL',
      'Build filtered search, pagination, and strict ownership authorization',
      'Implement keyboard-driven React workflow board',
      'Run end-to-end test suite and deploy to cloud hosting',
    ],
    estimatedHours: 30,
  },

  // AI/ML projects (4)
  {
    id: 'proj-ai-1',
    careerId: 'career-aiml',
    title: 'Student Performance Exploratory Data Analysis Notebook',
    description: 'Audit and analyze an open educational dataset using Python, NumPy, and Pandas to uncover study-habit correlations and data anomalies.',
    difficulty: 'Beginner',
    skillsPracticed: ['Python', 'Statistics', 'NumPy', 'Pandas', 'Data analysis'],
    expectedOutcome: 'Reproducible data report with statistical summaries, cleaned dataset pipeline, and documented bias checks.',
    prerequisites: ['Python', 'Mathematics fundamentals'],
    developmentStages: [
      'Load raw CSV dataset and inspect missing values and schema types',
      'Clean outliers and engineer derived study-consistency metrics in Pandas',
      'Compute correlation matrices and statistical significance tests',
      'Publish clean summary notebook with reproducible virtual environment',
    ],
    estimatedHours: 10,
  },
  {
    id: 'proj-ai-2',
    careerId: 'career-aiml',
    title: 'Interpretable House Price & Risk Predictor',
    description: 'Build an end-to-end scikit-learn Pipeline comparing linear, tree-based, and regularized models with stratified cross-validation and error analysis.',
    difficulty: 'Intermediate',
    skillsPracticed: ['Pandas', 'Data analysis', 'Machine learning fundamentals', 'Model evaluation'],
    expectedOutcome: 'Leakage-free supervised ML pipeline with documented RMSE/F1 benchmarks and feature importance analysis.',
    prerequisites: ['Data analysis', 'Statistics'],
    developmentStages: [
      'Create strict train/validation/test split before any preprocessing',
      'Build scikit-learn ColumnTransformer pipeline for numeric and categorical features',
      'Compare baseline linear model against gradient boosted trees via k-fold CV',
      'Inspect worst prediction residuals and document improvement iterations',
    ],
    estimatedHours: 16,
  },
  {
    id: 'proj-ai-3',
    careerId: 'career-aiml',
    title: 'PyTorch Handwritten Math Symbol Classifier',
    description: 'Train and evaluate a compact convolutional neural network in PyTorch with confusion matrix diagnostics and data augmentation.',
    difficulty: 'Intermediate',
    skillsPracticed: ['Python', 'Mathematics fundamentals', 'Deep learning fundamentals', 'Model evaluation'],
    expectedOutcome: 'Trained PyTorch CNN checkpoint with reproducible training curves, per-class precision/recall metrics, and inference script.',
    prerequisites: ['Machine learning fundamentals', 'NumPy'],
    developmentStages: [
      'Build PyTorch Dataset/DataLoader with normalization transforms',
      'Implement modular nn.Module CNN architecture and explicit training loop',
      'Track train vs validation loss to tune learning rate and dropout',
      'Generate confusion matrix and inspect misclassified samples',
    ],
    estimatedHours: 22,
  },
  {
    id: 'proj-ai-4',
    careerId: 'career-aiml',
    title: 'Grounded University Syllabus RAG Assistant API',
    description: 'Implement a document chunking, vector embedding, similarity retrieval, and grounded LLM Q&A service deployed behind a validated API.',
    difficulty: 'Advanced',
    skillsPracticed: ['Python', 'LLM concepts', 'Model evaluation', 'Model deployment'],
    expectedOutcome: 'Deployed retrieval-augmented API that answers syllabus questions strictly with source citations and offline fallback.',
    prerequisites: ['Deep learning fundamentals', 'Model evaluation'],
    developmentStages: [
      'Normalize and chunk PDF/markdown syllabus documents with source metadata',
      'Generate embeddings and persist vectors for cosine similarity lookup',
      'Enforce structured JSON citation responses and hallucination checks',
      'Expose rate-limited inference API with automated retrieval relevance tests',
    ],
    estimatedHours: 26,
  },

  // Embedded Systems projects (4)
  {
    id: 'proj-emb-1',
    careerId: 'career-embedded',
    title: 'Non-Blocking Traffic & Pedestrian Controller',
    description: 'Wire LEDs and debounced pushbuttons on a breadboard and implement a deterministic finite-state machine without blocking delay() calls.',
    difficulty: 'Beginner',
    skillsPracticed: ['C programming', 'Basic electrical concepts', 'Digital electronics', 'Arduino fundamentals'],
    expectedOutcome: 'Safe breadboard prototype powered by a clean state-machine loop with hardware-verified current-limiting resistors.',
    prerequisites: ['C programming', 'Basic electrical concepts'],
    developmentStages: [
      'Calculate LED resistor values and wire pull-up button circuit',
      'Model traffic light transitions as an explicit enum state machine',
      'Implement software debouncing and millis()-based timer ticks',
      'Verify edge cases and document pinout diagram',
    ],
    estimatedHours: 10,
  },
  {
    id: 'proj-emb-2',
    careerId: 'career-embedded',
    title: 'Smart Environmental Telemetry Node (I2C + UART)',
    description: 'Interface a temperature/humidity sensor over I2C, threshold-trigger a cooling fan via MOSFET, and stream checksummed telemetry packets over UART.',
    difficulty: 'Intermediate',
    skillsPracticed: ['Microcontrollers', 'Sensors and actuators', 'Embedded C', 'Communication protocols'],
    expectedOutcome: 'Working sensor-actuator firmware with datasheet-based I2C reads, safe actuator driving, and formatted serial telemetry.',
    prerequisites: ['Arduino fundamentals', 'Digital electronics'],
    developmentStages: [
      'Verify 3.3V/5V logic levels and I2C pull-up resistors on breadboard',
      'Write volatile-safe timer interrupt to sample sensor at fixed intervals',
      'Control fan speed with hardware PWM via MOSFET driver stage',
      'Transmit structured UART telemetry frames with CRC checksums',
    ],
    estimatedHours: 18,
  },
  {
    id: 'proj-emb-3',
    careerId: 'career-embedded',
    title: 'Bare-Metal Register Driver & Logic Analyzer Lab',
    description: 'Write a datasheet-driven SPI/I2C peripheral driver in pure Embedded C without high-level Arduino libraries and verify bus waveforms.',
    difficulty: 'Intermediate',
    skillsPracticed: ['C programming', 'Microcontrollers', 'Embedded C', 'Interfacing', 'Debugging'],
    expectedOutcome: 'Reusable C driver header/source pair verified against captured logic analyzer timing diagrams.',
    prerequisites: ['Microcontrollers', 'Communication protocols'],
    developmentStages: [
      'Read MCU reference manual register map and define bitmask macros',
      'Implement register-level GPIO and SPI/I2C transaction functions',
      'Capture clock and data lines to verify polarity, phase, and ACKs',
      'Isolate hardware calls behind a clean HAL interface',
    ],
    estimatedHours: 22,
  },
  {
    id: 'proj-emb-4',
    careerId: 'career-embedded',
    title: 'Autonomous Line-Tracking & Obstacle Rover Firmware',
    description: 'Architect a complete embedded system integrating IR array sensors, ultrasonic rangefinder, H-bridge motor PWM control, and fault-safe telemetry.',
    difficulty: 'Advanced',
    skillsPracticed: ['Embedded C', 'Sensors and actuators', 'Communication protocols', 'Interfacing', 'Debugging', 'Embedded project development'],
    expectedOutcome: 'Documented end-to-end embedded capstone with KiCad schematic, BOM, modular firmware, and bench test report.',
    prerequisites: ['Interfacing', 'Debugging'],
    developmentStages: [
      'Draft system block diagram, power budget, and schematic in KiCad',
      'Develop modular sensor, PID control, and H-bridge motor drivers',
      'Add watchdog safety stop and serial diagnostic command shell',
      'Run full physical calibration and publish hardware-software repository',
    ],
    estimatedHours: 32,
  },
];

export function seedDatabase(db: NexoraDatabase): void {
  const existingCareers = db.prepare(`SELECT COUNT(*) as count FROM careers`).get() as { count: number };
  if (existingCareers.count >= CAREERS.length) {
    return;
  }

  const tx = db.transaction(() => {
    const insertCareer = db.prepare(`
      INSERT OR IGNORE INTO careers (id, slug, name, tagline, description, target_audience, icon_key, accent_color, avg_duration_weeks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const c of CAREERS) {
      insertCareer.run(
        c.id,
        c.slug,
        c.name,
        c.tagline,
        c.description,
        c.targetAudience,
        c.iconKey,
        c.accentColor,
        c.avgDurationWeeks
      );
    }

    const insertSkill = db.prepare(`
      INSERT OR IGNORE INTO skills (id, slug, name, category, description, related_skills_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const insertCareerSkill = db.prepare(`
      INSERT OR IGNORE INTO career_skills (id, career_id, skill_id, recommended_proficiency, priority_weight, stage_order, relevance_note)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const insertPrereq = db.prepare(`
      INSERT OR IGNORE INTO skill_prerequisites (id, skill_id, prerequisite_skill_id)
      VALUES (?, ?, ?)
    `);

    for (const s of SKILLS) {
      insertSkill.run(s.id, s.slug, s.name, s.category, s.description, JSON.stringify(s.relatedSkills));
      insertCareerSkill.run(
        `cs-${s.careerId}-${s.id}`,
        s.careerId,
        s.id,
        s.recommendedProficiency,
        s.priorityWeight,
        s.stageOrder,
        s.relevanceNote
      );
    }

    for (const s of SKILLS) {
      for (const prereqId of s.prerequisites) {
        insertPrereq.run(`pre-${s.id}-${prereqId}`, s.id, prereqId);
      }
    }

    const insertResource = db.prepare(`
      INSERT OR IGNORE INTO learning_resources
      (id, skill_id, title, provider, url, topic, difficulty, resource_type, description, source_metadata_json, is_curated)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const insertChunk = db.prepare(`
      INSERT OR IGNORE INTO resource_chunks
      (id, resource_id, chunk_index, content, metadata_json, embedding_json)
      VALUES (?, ?, ?, ?, ?, NULL)
    `);

    for (const r of RESOURCES) {
      const metadata = {
        publisher: r.provider,
        verified: true,
        licenseOrAccess: r.licenseOrAccess,
        lastVerified: '2026-11',
      };
      insertResource.run(
        r.id,
        r.skillId,
        r.title,
        r.provider,
        r.url,
        r.topic,
        r.difficulty,
        r.resourceType,
        r.description,
        JSON.stringify(metadata)
      );

      r.studyChunks.forEach((chunkText, idx) => {
        insertChunk.run(
          `chunk-${r.id}-${idx}`,
          r.id,
          idx,
          chunkText,
          JSON.stringify({
            title: r.title,
            provider: r.provider,
            url: r.url,
            topic: r.topic,
            skillId: r.skillId,
            difficulty: r.difficulty,
            resourceType: r.resourceType,
            ...metadata,
          })
        );
      });
    }

    const insertProject = db.prepare(`
      INSERT OR IGNORE INTO projects
      (id, career_id, title, description, difficulty, skills_practiced_json, expected_outcome, prerequisites_json, development_stages_json, estimated_hours)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of PROJECTS) {
      insertProject.run(
        p.id,
        p.careerId,
        p.title,
        p.description,
        p.difficulty,
        JSON.stringify(p.skillsPracticed),
        p.expectedOutcome,
        JSON.stringify(p.prerequisites),
        JSON.stringify(p.developmentStages),
        p.estimatedHours
      );
    }
  });

  tx();
}
