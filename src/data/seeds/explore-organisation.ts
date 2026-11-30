import type { CultureItem, JobApplication, NewsArticle, OrganisationConfig, PeopleProfile, Product, ShopOrder, Vacancy } from "@/types/explore";
import { stamp, type SeedClock } from "../factories";

export const DEMO_ORG_ID = "org-himark";

/**
 * Sample Explore Organisation content for HIMARK SGC. All names, people and figures
 * are fictional demonstration content, editable by authorised administrators.
 */
export function seedExplore(clock: SeedClock) {
  const config: OrganisationConfig = {
    id: "orgcfg-himark",
    orgId: DEMO_ORG_ID,
    name: "HIMARK SGC",
    shortName: "HIMARK",
    tagline: "People. Process. Technology.",
    logo: {
      wordmark: "HIMARK",
      accentWord: "SGC",
      imageBlobId: null,
      artwork: {
        wordmark: "/assets/himark-wordmark.png",
        wordmarkInverse: "/assets/himark-wordmark-white.png",
        mark: "/assets/himark-mark.png",
        aspect: "1718/239",
        backgroundSize: "125.9% auto",
        backgroundPosition: "49.9% 50.8%",
      },
    },
    colours: { primary: "#0F1C2E", accent: "#00A7A0" },
    heroImage: { kind: "brand", alt: "Architectural monolith with a teal light wave" },
    description:
      "HIMARK is a consulting and technology firm that helps organisations in mining, resources and professional services run better. We combine operational expertise with purpose-built platforms to turn complex operations into clear, measurable performance.",
    mission: "To help organisations operate with clarity and confidence by uniting people, process and technology.",
    vision: "To be Africa's most trusted partner for operational excellence and practical digital transformation.",
    values: [
      { title: "Integrity first", description: "We do what we say, and we say what we see — even when it is uncomfortable." },
      { title: "Ownership", description: "We are trusted to manage our work, and we take responsibility for the outcome." },
      { title: "Craft", description: "We sweat the details of every deliverable, process map and line of code." },
      { title: "Partnership", description: "We succeed when our clients and colleagues succeed." },
    ],
    history:
      "HIMARK began as a small operations advisory practice serving mining houses in Gauteng. Clients kept asking for the tools behind our methods, so we built them. Today our consultants, engineers and designers deliver advisory work alongside the HiVE, UNISON, TRACE, VESPER and LOGIC ONE platforms.",
    strategicDirection:
      "Our strategy focuses on three moves: deepen our mining and resources expertise, scale our platforms across Southern Africa, and invest in the capability of our people through structured learning and recognised qualifications.",
    leadershipPhilosophy:
      "Autonomy with accountability. Leaders at HIMARK set clear outcomes, remove obstacles and trust people to do excellent work — then recognise it.",
    milestones: [
      { id: "ms-1", year: "2014", title: "Founded in Johannesburg", description: "A four-person operations advisory practice." },
      { id: "ms-2", year: "2017", title: "First platform: TRACE", description: "Assessments and audits move from spreadsheets to software." },
      { id: "ms-3", year: "2020", title: "HiVE and UNISON launch", description: "Delivery and client management platforms built from our consulting methods." },
      { id: "ms-4", year: "2023", title: "VESPER for mining operations", description: "Field workflows and production reporting for mining clients." },
      { id: "ms-5", year: "2026", title: "LOGIC ONE", description: "One home for knowledge, learning, compliance and performance." },
    ],
    divisions: [
      { id: "div-consulting", name: "Consulting Services", description: "Operational improvement, people and organisation, process and operating model." },
      { id: "div-platforms", name: "Products & Platforms", description: "HiVE, UNISON, TRACE, VESPER and LOGIC ONE." },
      { id: "div-digital", name: "Digital & Creative", description: "Digital presence, experience design and multimedia communications." },
      { id: "div-mining", name: "Mining & Resources", description: "Sector specialists for mining houses and their supply chains." },
    ],
    departments: ["Operations", "Engineering", "Consulting", "People", "Marketing & Creative", "Compliance & Governance", "Finance", "IT", "Leadership"],
    locations: ["Johannesburg", "Pretoria", "Rustenburg", "Remote (South Africa)"],
    contact: { email: "hello@himark.example", phone: "+27 10 000 0000", address: "Sandton, Johannesburg, South Africa", website: "https://himark.example" },
    enabledModules: { story: true, people: true, life: true, careers: true, news: true, awards: true, shop: true },
    sectionVisibility: { overview: "public", story: "public", people: "public", life: "public", careers: "public", news: "public", awards: "public", shop: "employees" },
    currency: { code: "ZAR", locale: "en-ZA" },
    shop: { employeePricing: true, checkoutMode: "demo" },
    careers: { externalApplyUrl: null },
    // Overview hub. URLs stay empty until each system is connected; training courses already exist.
    hub: {
      systems: [
        { id: "sys-hive", name: "HiVE", description: "Project delivery & execution", icon: "layers", url: null, learnHref: "/learning/library/c-hive", visible: true },
        { id: "sys-unison", name: "UNISON", description: "Client relationship management", icon: "users", url: null, learnHref: "/learning/library/c-unison", visible: true },
        { id: "sys-trace", name: "TRACE", description: "Assessments & audits", icon: "shield", url: null, learnHref: "/learning/library/c-trace", visible: true },
        { id: "sys-vesper", name: "VESPER", description: "Mining technology", icon: "hardhat", url: null, learnHref: "/learning/library/c-vesper", visible: true },
        { id: "sys-m365", name: "Microsoft 365", description: "Productivity & collaboration", icon: "office", url: "https://www.office.com", learnHref: null, visible: true },
        { id: "sys-payroll", name: "Payroll", description: "Payslips, leave & employee services", icon: "wallet", url: null, learnHref: null, visible: true },
        { id: "sys-esign", name: "eSign", description: "Electronic signatures & approvals", icon: "signature", url: null, learnHref: null, visible: true },
      ],
      resources: [
        { id: "res-assets", title: "Company Assets", description: "Images, brand media & logos", icon: "image", includes: ["Approved company photographs", "Brand imagery", "Logos", "Brand guidelines", "Marketing assets", "Product imagery", "Downloadable media"], href: "/documents/f-brand", visible: true },
        { id: "res-templates", title: "Templates", description: "Presentations, documents & more", icon: "template", includes: ["PowerPoint presentation templates", "Word document templates", "Proposal templates", "Letterheads", "Report templates", "Email signatures"], href: "/documents/f-templates", visible: true },
        { id: "res-policies", title: "Policies & Guidelines", description: "Company policies, SOPs & standards", icon: "book", includes: ["Company policies", "Standard operating procedures", "HR policies", "Governance documents", "Organisational standards"], href: "/documents/f-policies", visible: true },
        { id: "res-learning", title: "Learning Library", description: "Courses, product learning & training", icon: "graduation", includes: ["Internal product training", "Service and retainer training", "Employee onboarding", "Professional learning materials"], href: "/learning/library", visible: true },
      ],
      hiddenSections: [],
      featuredNewsId: null,
    },
    // The configured head-office address; the pin marks Sandton, Johannesburg (refine the exact point in configuration).
    offices: [{ id: "off-head", name: "Head office", addressLines: ["Sandton, Johannesburg", "South Africa"], latitude: -26.1076, longitude: 28.0567 }],
    // Demo contacts on the organisation's example domain; replace with real ones in configuration.
    supportContacts: [
      { id: "sc-hr", kind: "hr", label: "HR Support", description: "People, policy and employee services", email: "people@himark.example" },
      { id: "sc-it", kind: "it", label: "IT Support", description: "Systems, access and devices", email: "itsupport@himark.example" },
      { id: "sc-fin", kind: "finance", label: "Finance Support", description: "Claims, payments and invoices", email: "finance@himark.example" },
      { id: "sc-fac", kind: "facilities", label: "Facilities / Office Coordinator", description: "Office services, access and facilities", email: "facilities@himark.example" },
    ],
    structure: {
      title: "Organisational structure",
      principles: ["Centralised leadership", "Mining & Resources division", "Specialist client delivery"],
      governance: { title: "Board & executive governance", items: ["EXCO", "MANCO", "Specialist oversight committees"] },
      board: { title: "Board of Directors", note: "Governance & strategic oversight" },
      chief: { id: "ex-ceo", title: "Group Chief Executive Officer (CEO)", badge: "Group", emphasis: true, profileId: "pp-ceo" },
      support: { title: "Executive support", items: ["Executive assistance", "Strategy / PMO", "Internal communications"] },
      executives: [
        { id: "ex-cio", title: "Group CIO", profileId: "pp-cto" },
        { id: "ex-cmo", title: "Group CMO", emphasis: true, profileId: "pp-cmo" },
        { id: "ex-coo", title: "Group COO", emphasis: true, profileId: "pp-coo" },
        { id: "ex-cgo", title: "Group CGO", profileId: "pp-cgo" },
        { id: "ex-cfo", title: "Group CFO", profileId: "pp-cfo" },
      ],
      departmentsCaption: ["Group corporate departments", "Serving the industry division"],
      departments: [
        {
          id: "dp-eng",
          name: "Engineering",
          head: "Head of Engineering",
          headProfileId: "pp-craig",
          headPurpose: "Leads the engineering practice that builds and runs HIMARK's platforms and client software.",
          headResponsibilities: ["Set engineering standards, architecture and delivery practices", "Plan capacity across product and client work", "Grow and mentor the engineering team"],
          reportsToExecutiveId: "ex-cio",
          memberProfileIds: [],
          positions: [
            { id: "pos-eng-1", title: "Product Management & UX/UI", purpose: "Turns client and user needs into clear product decisions and usable designs.", responsibilities: ["Own product discovery and the roadmap for assigned products", "Design user journeys, prototypes and interfaces", "Validate designs with users before build"], holderProfileId: "pp-anele" },
            { id: "pos-eng-2", title: "Frontend Engineering", purpose: "Builds fast, accessible interfaces for web and mobile products.", responsibilities: ["Develop and test user interfaces", "Maintain the shared component library", "Meet accessibility and performance standards"], holderProfileId: null },
            { id: "pos-eng-3", title: "Backend Engineering", purpose: "Builds the services, data models and business logic behind every product.", responsibilities: ["Design and build APIs and services", "Model and protect product data", "Monitor and improve service reliability"], holderProfileId: "pp-thabo" },
            { id: "pos-eng-4", title: "Mediation / API Engineering", purpose: "Connects HIMARK platforms with client systems and third-party data.", responsibilities: ["Build and maintain integrations and data pipelines", "Define API contracts with client teams", "Monitor data quality across integrations"], holderProfileId: "pp-ruan" },
            { id: "pos-eng-5", title: "QA & Automation", purpose: "Makes sure every release works as intended before it reaches clients.", responsibilities: ["Plan and run functional and regression testing", "Build automated test suites", "Report quality risks before release"], holderProfileId: null },
            { id: "pos-eng-6", title: "Cloud & DevOps", purpose: "Keeps platforms secure, available and easy to release.", responsibilities: ["Run cloud infrastructure and environments", "Maintain build and release pipelines", "Lead incident response and backups"], holderProfileId: "pp-pieter" },
          ],
        },
        {
          id: "dp-mkt",
          name: "Marketing & Creative",
          head: "Head of Marketing",
          headProfileId: "pp-refilwe",
          headPurpose: "Leads how HIMARK presents itself, wins work and communicates with clients and the market.",
          headResponsibilities: ["Set the marketing and brand strategy", "Support business development and proposals", "Lead the creative and multimedia team"],
          reportsToExecutiveId: "ex-cmo",
          memberProfileIds: [],
          positions: [
            { id: "pos-mkt-1", title: "Marketing & Growth", purpose: "Builds awareness and demand for HIMARK's services and products.", responsibilities: ["Plan and run marketing campaigns", "Track pipeline and campaign results", "Manage digital channels"], holderProfileId: null },
            { id: "pos-mkt-2", title: "Business Development", purpose: "Finds and develops new client opportunities.", responsibilities: ["Identify and qualify new opportunities", "Build relationships with prospective clients", "Coordinate bids with delivery teams"], holderProfileId: null },
            { id: "pos-mkt-3", title: "Brand & Content", purpose: "Keeps every HIMARK message clear, consistent and on brand.", responsibilities: ["Write and edit content across channels", "Maintain brand guidelines", "Review client-facing material"], holderProfileId: "pp-jason" },
            { id: "pos-mkt-4", title: "Multimedia Production", purpose: "Produces video, photography and motion content.", responsibilities: ["Plan and produce video and photo content", "Edit and deliver multimedia assets", "Maintain the media library"], holderProfileId: "pp-nomsa" },
            { id: "pos-mkt-5", title: "Creative Design", purpose: "Designs visual material for campaigns, proposals and products.", responsibilities: ["Design campaign and presentation material", "Apply and evolve the visual identity", "Support product teams with visual design"], holderProfileId: null },
            { id: "pos-mkt-6", title: "Commercial Proposals", purpose: "Prepares clear, compliant proposals and tender responses.", responsibilities: ["Coordinate proposal content and pricing inputs", "Ensure tender compliance", "Maintain the proposal content library"], holderProfileId: null },
          ],
        },
        {
          id: "dp-con",
          name: "Consulting",
          head: "Head of Consulting",
          headProfileId: "pp-bongani",
          headPurpose: "Leads HIMARK's consulting practice and the quality of every client engagement.",
          headResponsibilities: ["Set consulting methods and quality standards", "Allocate consultants to engagements", "Maintain senior client relationships"],
          reportsToExecutiveId: "ex-coo",
          memberProfileIds: [],
          positions: [
            { id: "pos-con-1", title: "Client Operations / Engagement", purpose: "Runs day-to-day delivery for client engagements.", responsibilities: ["Plan and lead engagement delivery", "Manage scope, risks and client communication", "Report progress to clients and leadership"], holderProfileId: "pp-tumi" },
            { id: "pos-con-2", title: "Business Analysis", purpose: "Clarifies client requirements and turns them into workable solutions.", responsibilities: ["Run requirement workshops", "Document processes and requirements", "Support testing and handover"], holderProfileId: "pp-zanele" },
            { id: "pos-con-3", title: "Process Engineering", purpose: "Redesigns operational processes for measurable improvement.", responsibilities: ["Map and analyse current processes", "Design and pilot improved processes", "Measure results after rollout"], holderProfileId: null },
            { id: "pos-con-4", title: "Management Consulting", purpose: "Advises client leaders on strategy, operating models and change.", responsibilities: ["Diagnose operational and organisational issues", "Develop recommendations and roadmaps", "Guide client leaders through change"], holderProfileId: "pp-kagiso" },
            { id: "pos-con-5", title: "Client Relationship Management", purpose: "Keeps long-term client relationships healthy and growing.", responsibilities: ["Maintain regular contact with key clients", "Track satisfaction and follow up on issues", "Identify opportunities for further work"], holderProfileId: null },
          ],
        },
        {
          id: "dp-ppl",
          name: "People & Operations",
          head: "Head of People & Operations",
          headProfileId: "pp-john",
          headPurpose: "Leads the people, administration and internal operations that keep HIMARK running.",
          headResponsibilities: ["Set people and operations policies", "Oversee recruitment, onboarding and administration", "Run internal business operations and suppliers"],
          reportsToExecutiveId: "ex-coo",
          memberProfileIds: ["pp-naledi", "pp-sipho"],
          positions: [
            { id: "pos-ppl-1", title: "People & Administration", purpose: "Supports employees through the employment lifecycle.", responsibilities: ["Maintain employee records and HR administration", "Advise managers on people matters", "Coordinate performance and development cycles"], holderProfileId: "pp-lerato" },
            { id: "pos-ppl-2", title: "Talent / Recruitment", purpose: "Attracts and hires people who strengthen HIMARK.", responsibilities: ["Run recruitment for open roles", "Manage the candidate experience", "Build talent pipelines and partnerships"], holderProfileId: null },
            { id: "pos-ppl-3", title: "Employee Onboarding", purpose: "Helps new employees become productive and connected quickly.", responsibilities: ["Coordinate onboarding programmes", "Prepare induction learning and material", "Check in with new starters in their first months"], holderProfileId: "pp-megan" },
            { id: "pos-ppl-4", title: "Procurement & Vendors", purpose: "Buys goods and services well and manages supplier relationships.", responsibilities: ["Run procurement processes", "Manage supplier contracts and performance", "Control purchasing against budgets"], holderProfileId: null },
            { id: "pos-ppl-5", title: "Internal Business Operations", purpose: "Keeps offices, tools and internal processes working smoothly.", responsibilities: ["Coordinate facilities and internal logistics", "Maintain internal operating procedures", "Support field and site operations"], holderProfileId: "pp-palesa" },
          ],
        },
        {
          id: "dp-gov",
          name: "Governance & Compliance",
          head: "Head of Governance & Compliance",
          headProfileId: "pp-nkosinathi",
          headPurpose: "Leads governance, risk and compliance so HIMARK operates responsibly and lawfully.",
          headResponsibilities: ["Maintain the governance and risk framework", "Oversee regulatory and policy compliance", "Report to the board on governance matters"],
          reportsToExecutiveId: "ex-cgo",
          memberProfileIds: [],
          positions: [
            { id: "pos-gov-1", title: "Governance & Risk", purpose: "Identifies and manages risks across the business.", responsibilities: ["Maintain the risk register", "Run risk assessments with business owners", "Track mitigation actions"], holderProfileId: null },
            { id: "pos-gov-2", title: "Regulatory Compliance", purpose: "Keeps HIMARK compliant with laws, regulations and client requirements.", responsibilities: ["Monitor regulatory obligations", "Maintain policies and compliance training", "Coordinate compliance declarations"], holderProfileId: "pp-ayesha" },
            { id: "pos-gov-3", title: "Information Governance", purpose: "Ensures information is classified, retained and handled correctly.", responsibilities: ["Maintain information classification and retention rules", "Oversee document and records management", "Support data-sharing agreements"], holderProfileId: null },
            { id: "pos-gov-4", title: "Privacy & Quality Standards", purpose: "Protects personal information and maintains quality standards.", responsibilities: ["Run privacy impact assessments", "Handle data subject requests", "Maintain quality management standards"], holderProfileId: "pp-leah" },
            { id: "pos-gov-5", title: "Independent audit: board route", purpose: "Gives the board an independent view of controls and assurance.", responsibilities: ["Coordinate internal and external audits", "Track audit findings to closure", "Report audit results to the board"], holderProfileId: null },
          ],
        },
        {
          id: "dp-fin",
          name: "Finance",
          head: "Head of Finance",
          headProfileId: "pp-anton",
          headPurpose: "Leads financial management, reporting and control across HIMARK.",
          headResponsibilities: ["Own financial reporting and controls", "Lead budgeting and financial planning", "Manage cash, tax and external advisers"],
          reportsToExecutiveId: "ex-cfo",
          memberProfileIds: [],
          positions: [
            { id: "pos-fin-1", title: "Accounting & Reporting", purpose: "Keeps accurate books and produces reliable financial reports.", responsibilities: ["Maintain the general ledger", "Prepare monthly and annual reports", "Support external audits"], holderProfileId: "pp-busisiwe" },
            { id: "pos-fin-2", title: "Billing & Collections", purpose: "Invoices clients accurately and collects payments on time.", responsibilities: ["Prepare and issue client invoices", "Follow up on outstanding payments", "Reconcile client accounts"], holderProfileId: "pp-kyle" },
            { id: "pos-fin-3", title: "Financial Planning", purpose: "Plans and forecasts HIMARK's financial performance.", responsibilities: ["Prepare budgets and forecasts", "Analyse performance against plan", "Model the financial impact of decisions"], holderProfileId: null },
            { id: "pos-fin-4", title: "Treasury & Cashflow", purpose: "Manages cash, banking and liquidity.", responsibilities: ["Forecast and manage cashflow", "Manage banking relationships", "Process supplier payments"], holderProfileId: null },
            { id: "pos-fin-5", title: "Tax / External Specialists", purpose: "Manages tax compliance and specialist external advisers.", responsibilities: ["Prepare and submit tax returns", "Coordinate external tax and legal advisers", "Monitor changes in tax legislation"], holderProfileId: null },
          ],
        },
      ],
      divisionsCaption: ["Industry division", "Led by the divisional managing director (MD)", "Reports to the Group CEO"],
      divisions: [
        { id: "id-mining", name: "HIMARK Mining & Resources", description: "Mining operators, investment firms and the mineral value chain", stage: "active", stageLabel: "Active focus", lead: "Divisional Managing Director — Mining & Resources", leadProfileId: "pp-mpho", offering: ["VESPER", "Mining Operating System"] },
      ],
      commercialCaption: "Every division follows one group commercial model",
      commercialModel: [
        { id: "cm-ret", title: "Consulting retainers", points: ["Monthly credits", "Continuing client operations"] },
        { id: "cm-prj", title: "Standalone projects", points: ["Scoped credits", "Defined outcomes"] },
        { id: "cm-sw", title: "Flagship software", points: ["Industry-specific subscriptions", "VESPER in Mining (and future products)"] },
      ],
      pods: { title: "Client operations pods", points: ["Division-aligned delivery teams (per client)", "Engagement Lead + Business Analyst + Process Engineer + Assigned Engineering / Creative Specialists"] },
      reporting: ["Divisional managing directors (MDs) report to the Group CEO", "Group department heads report to their respective group executives"],
    },
    ...stamp(clock, 200),
  };

  const person = (
    id: string,
    name: string,
    title: string,
    department: string,
    division: string,
    expertise: string[],
    bio: string,
    opts: { leader?: boolean; userId?: string; publicVisible?: boolean; order?: number; status?: PeopleProfile["status"] } = {},
  ): PeopleProfile => ({
    id,
    orgId: DEMO_ORG_ID,
    userId: opts.userId ?? null,
    name,
    title,
    department,
    division,
    expertise,
    bio,
    isLeader: !!opts.leader,
    // Same address pattern as Workspace accounts (first.last@domain).
    workEmail: `${name.split(" ")[0]}.${name.split(" ").slice(1).join("")}@himark.example`.toLowerCase(),
    extension: null,
    officeId: "off-head",
    // Placeholder photographs until real ones are uploaded (Edit (admin) → Gallery).
    gallery: [1, 2, 3, 4, 5, 6].map((n) => ({ kind: "demo" as const, seed: id.length * 31 + name.length * 7 + n * 13, alt: `Placeholder photograph ${n} of ${name}` })),
    roleOverview: null,
    responsibilities: [],
    contributions: [],
    birthday: null,
    shareBirthday: false,
    photo: { kind: "demo", seed: id.length * 31 + name.length * 7, alt: `Portrait placeholder for ${name}` },
    visibleToEmployees: true,
    visibleToPublic: opts.publicVisible ?? true,
    status: opts.status ?? "published",
    order: opts.order ?? 50,
    ...stamp(clock, 120),
  });

  const people: PeopleProfile[] = [
    person("pp-ceo", "Thandiwe Nkosi", "Chief Executive Officer", "Leadership", "Consulting Services", ["Strategy", "Mining operations", "Executive leadership"], "Thandiwe founded HIMARK after fifteen years in mining operations. She leads the firm's strategy and still spends time on client sites every month.", { leader: true, order: 1 }),
    person("pp-cto", "Daniel Mokwena", "Chief Information Officer", "Leadership", "Products & Platforms", ["Platform architecture", "Data engineering", "Product strategy"], "Daniel leads the platforms division and the engineering teams behind HiVE, UNISON, TRACE, VESPER and LOGIC ONE.", { leader: true, order: 2 }),
    person("pp-coo", "Sarah van der Merwe", "Chief Operating Officer", "Leadership", "Consulting Services", ["Delivery excellence", "Commercial management"], "Sarah makes sure every engagement is delivered well and every team has the capacity to do its best work.", { leader: true, order: 3 }),
    person("pp-john", "John Mathebula", "Head of Operations", "Operations", "Mining & Resources", ["Operations management", "VESPER rollouts", "Business analysis"], "John leads HIMARK's operations team and the VESPER field rollouts. He is completing an MBA at Wits.", { leader: true, userId: "u-john", order: 4 }),
    person("pp-ayesha", "Ayesha Patel", "Compliance Lead", "Compliance & Governance", "Consulting Services", ["POPIA", "Governance frameworks", "Policy design"], "Ayesha designs HIMARK's governance framework and advises clients on practical compliance.", { userId: "u-ayesha", order: 10 }),
    person("pp-naledi", "Naledi Mokoena", "Process Engineer", "Operations", "Mining & Resources", ["Lean Six Sigma", "Process mapping", "Shift handover"], "Naledi improves how operations run — most recently cutting shift-handover delays on two mining sites.", { userId: "u-naledi", order: 20 }),
    person("pp-thabo", "Thabo Maseko", "Software Engineer (Backend)", "Engineering", "Products & Platforms", ["APIs", "AWS", "Integration"], "Thabo builds the integrations that connect HIMARK's platforms with client systems.", { userId: "u-thabo", order: 21 }),
    person("pp-kagiso", "Kagiso Lebone", "Consultant (Mining)", "Consulting", "Mining & Resources", ["Mining value chain", "Operational diagnostics"], "Kagiso works with mining clients on operational diagnostics and improvement roadmaps.", { userId: "u-kagiso", order: 22 }),
    person("pp-lerato", "Lerato Dlamini", "People Partner", "People", "Consulting Services", ["Talent development", "Organisation design"], "Lerato partners with teams on growth, development plans and wellbeing.", { userId: "u-lerato", order: 23 }),
    person("pp-megan", "Megan Fourie", "Learning Designer", "People", "Digital & Creative", ["Instructional design", "Video learning"], "Megan designs the learning programmes in LOGIC ONE.", { userId: "u-megan", order: 24 }),
    person("pp-anele", "Anele Zulu", "UX Designer", "Engineering", "Digital & Creative", ["Experience design", "Usability research"], "Anele designs the experiences behind HIMARK's products.", { userId: "u-anele", order: 25, publicVisible: false }),
    person("pp-sipho", "Sipho Ndlovu", "Delivery Analyst", "Operations", "Consulting Services", ["Delivery management", "Reporting"], "Sipho keeps client delivery on track and reporting clear.", { userId: "u-sipho", order: 26 }),

    // Group executives (fictional).
    person("pp-cmo", "Kamogelo Seabi", "Chief Marketing Officer", "Leadership", "Digital & Creative", ["Brand leadership", "Market development", "Communications"], "Kamogelo leads HIMARK's brand, marketing and market development across the group.", { leader: true, order: 3 }),
    person("pp-cgo", "Hannah Petersen", "Chief Governance Officer", "Leadership", "Consulting Services", ["Corporate governance", "Board relations", "Risk oversight"], "Hannah oversees governance, risk and compliance for the group and works closely with the board.", { leader: true, order: 4 }),
    person("pp-cfo", "Rajesh Moodley", "Chief Financial Officer", "Leadership", "Consulting Services", ["Corporate finance", "Investor relations", "Financial strategy"], "Rajesh leads group finance, from planning and capital to reporting and controls.", { leader: true, order: 4 }),

    // Divisional and departmental leadership (fictional).
    person("pp-mpho", "Mpho Radebe", "Divisional Managing Director — Mining & Resources", "Leadership", "Mining & Resources", ["Mining operations", "Client leadership", "P&L management"], "Mpho leads the Mining & Resources division and its relationships with mining houses, from first diagnostic to VESPER rollout.", { leader: true, order: 5 }),
    person("pp-craig", "Craig Naidoo", "Head of Engineering", "Engineering", "Products & Platforms", ["Engineering leadership", "Platform delivery", "Cloud architecture"], "Craig leads the engineering teams that build and run HIMARK's platforms.", { leader: true, order: 6 }),
    person("pp-refilwe", "Refilwe Molefe", "Head of Marketing", "Marketing & Creative", "Digital & Creative", ["Brand strategy", "Growth marketing", "Proposals"], "Refilwe leads marketing, brand and the creative studio, and shapes HIMARK's commercial proposals.", { leader: true, order: 7 }),
    person("pp-bongani", "Bongani Cele", "Head of Consulting", "Consulting", "Consulting Services", ["Management consulting", "Operating models", "Client engagement"], "Bongani leads the consulting practice and its engagement, analysis and process engineering teams.", { leader: true, order: 8 }),
    person("pp-nkosinathi", "Nkosinathi Dube", "Head of Governance & Compliance", "Compliance & Governance", "Consulting Services", ["Corporate governance", "Risk management", "Regulatory compliance"], "Nkosinathi oversees governance, risk and compliance across the group and its client work.", { leader: true, order: 9 }),
    person("pp-anton", "Anton Steyn", "Head of Finance", "Finance", "Consulting Services", ["Financial planning", "Commercial finance", "Treasury"], "Anton leads finance, from billing and reporting to planning and cash flow.", { leader: true, order: 10 }),

    // Workspace employees who did not have a profile yet.
    person("pp-pieter", "Pieter van Wyk", "IT Systems Lead", "IT", "Products & Platforms", ["Cloud infrastructure", "DevOps", "Identity and access"], "Pieter runs HIMARK's cloud infrastructure and keeps platforms secure and available.", { userId: "u-pieter", order: 27 }),
    person("pp-ruan", "Ruan Botha", "Data Engineer", "Engineering", "Products & Platforms", ["Data pipelines", "Analytics", "Mining data"], "Ruan builds the data pipelines behind VESPER's production reporting.", { userId: "u-ruan", order: 28 }),
    person("pp-zanele", "Zanele Khumalo", "Business Analyst", "Consulting", "Mining & Resources", ["Requirements analysis", "Process mapping"], "Zanele turns client problems into clear requirements and workable processes.", { userId: "u-zanele", order: 29 }),
    person("pp-tumi", "Tumi Sithole", "Engagement Manager", "Consulting", "Mining & Resources", ["Engagement leadership", "Client relationships"], "Tumi leads client engagements day to day and keeps delivery and relationships healthy.", { userId: "u-tumi", order: 30 }),
    person("pp-palesa", "Palesa Mahlangu", "Field Operations Coordinator", "Operations", "Mining & Resources", ["Field coordination", "Site logistics"], "Palesa coordinates field teams and site visits for operational engagements.", { userId: "u-palesa", order: 31 }),

    // Additional team members (fictional).
    person("pp-jason", "Jason Pillay", "Brand & Content Specialist", "Marketing & Creative", "Digital & Creative", ["Brand writing", "Content strategy"], "Jason writes and edits HIMARK's brand, web and campaign content.", { order: 32 }),
    person("pp-nomsa", "Nomsa Shabalala", "Multimedia Producer", "Marketing & Creative", "Digital & Creative", ["Video production", "Motion design"], "Nomsa produces the films, animations and visuals behind HIMARK's stories.", { order: 33 }),
    person("pp-leah", "Leah Govender", "Risk & Privacy Analyst", "Compliance & Governance", "Consulting Services", ["POPIA", "Risk registers", "Privacy impact assessments"], "Leah maintains the risk register and runs privacy impact assessments.", { order: 34 }),
    person("pp-busisiwe", "Busisiwe Ntuli", "Financial Accountant", "Finance", "Consulting Services", ["Financial reporting", "Month-end close"], "Busisiwe runs month-end close and financial reporting.", { order: 35 }),
    person("pp-kyle", "Kyle Adams", "Billing Analyst", "Finance", "Consulting Services", ["Billing", "Collections", "Credit control"], "Kyle manages client billing, credits and collections.", { order: 36 }),
  ];
  // Sample shared birthdays (day and month only) so the demo shows celebrations; employees set their own in My profile.
  const birthdayIn = (days: number) => {
    const d = new Date(clock.now);
    d.setDate(d.getDate() + days);
    return { month: d.getMonth() + 1, day: d.getDate() };
  };
  for (const [id, days] of [["pp-naledi", 0], ["pp-kagiso", 0], ["pp-megan", 4], ["pp-ruan", 9], ["pp-leah", 16], ["pp-kyle", 23], ["pp-lerato", 140]] as const) {
    const p = people.find((x) => x.id === id);
    if (p) Object.assign(p, { birthday: birthdayIn(days), shareBirthday: true });
  }

  const img = (seed: number, alt: string) => ({ kind: "demo" as const, seed, alt });
  const culture: CultureItem[] = (
    [
      ["story", "What 'autonomy with accountability' looks like on a Monday", "How our teams plan their own weeks and stay accountable to each other.", "No timesheets for the sake of it, no micromanagement. Each person plans their week in LOGIC ONE, flags blockers early and shares what they delivered. Managers focus on outcomes and on removing obstacles.", -12, "public", 11],
      ["event", "HIMARK Summer Social 2026", "Our end-of-year gathering at the Cradle of Humankind.", "Teams from Johannesburg, Pretoria and Rustenburg came together for a day of hiking, a long lunch and the annual recognition awards.", -20, "public", 23],
      ["activity", "Rustenburg site day with the VESPER team", "Engineers spent a day on site with the supervisors who use VESPER.", "Nothing beats watching a shift handover in person. The day produced fourteen improvement ideas — six are already in the product.", -35, "public", 37],
      ["achievement", "Three new CBAP-certified analysts", "Congratulations to the team members who earned their CBAP this year.", "Our business analysis practice keeps growing. Three colleagues passed their CBAP exams with support from the HIMARK learning budget.", -48, "employees", 41],
      ["development", "Study support: up to R100,000 per year", "How HIMARK funds qualifications from short courses to MBAs.", "Every employee can request funding for external learning linked to their development plan. Requests are reviewed quarterly and approved against a transparent budget.", -60, "public", 53],
      ["spotlight", "Spotlight: Naledi Mokoena, Process Engineer", "Naledi on Lean thinking, mining sites and the checklist that saved 14 minutes per shift.", "Naledi joined HIMARK three years ago. Her shift-handover checklist cut handover time by a third during the pilot — and it started as a sticky note.", -15, "public", 67],
      ["gallery", "Moments from 2026", "A look back at the year in pictures.", "From client workshops to site visits and team celebrations.", -5, "public", 79],
      ["story", "Mentorship circles for graduates", "Every graduate is paired with a mentor and a peer circle.", "Graduates meet their circle fortnightly and their mentor monthly for their first year.", -75, "employees", 83],
      ["event", "Year-end leadership briefing", "The executive team shares the year's results and next year's priorities.", "Join the leadership team for a look back at the year, the priorities for next year and an open question session.", 6, "employees", 89],
    ] as const
  ).map(([kind, title, summary, body, day, audience, seed], i) => ({
    id: `cul-${i + 1}`,
    orgId: DEMO_ORG_ID,
    kind,
    title,
    summary,
    body,
    date: clock.iso(day, 10),
    image: img(seed, title),
    gallery: kind === "gallery" || kind === "event" ? [img(seed + 1, `${title} photo 1`), img(seed + 2, `${title} photo 2`), img(seed + 3, `${title} photo 3`), img(seed + 4, `${title} photo 4`)] : [],
    videoUrl: null,
    location: day > 0 ? "Head office and online" : null,
    status: "published",
    audience,
    ...stamp(clock, -day),
  }));

  const vacancy = (id: string, title: string, department: string, division: string, location: string, employmentType: Vacancy["employmentType"], workingArrangement: Vacancy["workingArrangement"], deadline: number, summary: string, responsibilities: string[], requirements: string[], opts: { status?: Vacancy["status"]; audience?: Vacancy["audience"] } = {}): Vacancy => ({
    id,
    orgId: DEMO_ORG_ID,
    title,
    department,
    division,
    location,
    employmentType,
    workingArrangement,
    deadline: clock.iso(deadline, 17),
    summary,
    responsibilities,
    requirements,
    applyUrl: null,
    status: opts.status ?? "published",
    audience: opts.audience ?? "public",
    publishedAt: opts.status === "draft" ? null : clock.iso(-10),
    ...stamp(clock, 12),
  });

  const vacancies: Vacancy[] = [
    vacancy("job-1", "Senior Business Analyst", "Consulting", "Consulting Services", "Johannesburg", "Permanent", "Hybrid", 21, "Lead requirements and process analysis on operational improvement engagements.", ["Facilitate requirements workshops with client stakeholders", "Model current and future-state processes", "Translate findings into delivery backlogs in HiVE"], ["5+ years in business analysis", "CBAP or equivalent (advantageous)", "Strong facilitation and writing skills"]),
    vacancy("job-2", "Backend Engineer (Platforms)", "Engineering", "Products & Platforms", "Pretoria", "Permanent", "Hybrid", 28, "Build reliable services and integrations for HIMARK's platforms.", ["Design and build APIs", "Own integrations with client systems", "Improve reliability and observability"], ["3+ years backend engineering", "TypeScript or .NET", "Cloud experience (AWS or Azure)"]),
    vacancy("job-3", "Mining Operations Consultant", "Consulting", "Mining & Resources", "Rustenburg", "Permanent", "On-site", 14, "Help mining clients improve production, safety and reporting.", ["Run operational diagnostics on site", "Support VESPER implementations", "Coach supervisors on new workflows"], ["Mining engineering or operations background", "Valid driver's licence", "Willingness to travel to sites"]),
    vacancy("job-4", "UX Designer", "Engineering", "Digital & Creative", "Remote (South Africa)", "Fixed-term contract", "Remote", 35, "Design clear, calm experiences for enterprise users.", ["Run usability research with field users", "Design flows and prototypes", "Contribute to the design system"], ["Portfolio of product design work", "Experience with design systems"]),
    vacancy("job-5", "Graduate Programme 2027 — Consulting", "Consulting", "Consulting Services", "Johannesburg", "Graduate programme", "On-site", 45, "A two-year programme rotating through our consulting practices.", ["Rotate through three practices", "Complete the HIMARK foundations curriculum", "Work on real client engagements"], ["Degree in engineering, commerce or information systems (2026 graduates)", "Curiosity and strong communication"]),
    vacancy("job-6", "Learning Experience Lead (internal)", "People", "Consulting Services", "Johannesburg", "Permanent", "Hybrid", 18, "Internal opportunity: lead learning design for LOGIC ONE.", ["Own the learning roadmap", "Lead content designers"], ["Instructional design leadership"], { audience: "employees" }),
    vacancy("job-7", "Data Engineer", "Engineering", "Products & Platforms", "Pretoria", "Permanent", "Hybrid", -5, "Build data pipelines for reporting across our platforms.", ["Build pipelines", "Model reporting data"], ["SQL and Python"], { status: "closed" }),
    vacancy("job-8", "Commercial Manager", "Leadership", "Consulting Services", "Johannesburg", "Permanent", "Hybrid", 40, "Draft vacancy awaiting approval.", ["Manage retainers and commercials"], ["Commercial management experience"], { status: "draft" }),
  ];

  const article = (id: string, title: string, category: NewsArticle["category"], summary: string, body: string, day: number, opts: { featured?: boolean; audience?: NewsArticle["audience"]; status?: NewsArticle["status"]; author?: string; seed?: number } = {}): NewsArticle => ({
    id,
    orgId: DEMO_ORG_ID,
    title,
    category,
    summary,
    body,
    author: opts.author ?? "HIMARK Communications",
    featured: !!opts.featured,
    publishedAt: opts.status === "draft" ? null : clock.iso(day, 9),
    image: img(opts.seed ?? id.length * 13 + day, title),
    status: opts.status ?? "published",
    audience: opts.audience ?? "public",
    ...stamp(clock, Math.abs(day)),
  });

  const news: NewsArticle[] = [
    article("news-1", "Introducing LOGIC ONE", "Company news", "Our new home for knowledge, learning, compliance and performance.", "Today we launched LOGIC ONE across HIMARK. It brings our documents, learning, compliance obligations and performance agreements into one calm, secure workspace — and it is the platform we will offer to clients next year.\n\nLOGIC ONE is built on a simple principle: autonomy with accountability.", -3, { featured: true, author: "Daniel Mokwena", seed: 501 }),
    article("news-2", "VESPER phase 2 approved for Rustenburg", "Achievements", "Our mining client has approved the second phase of the VESPER rollout.", "Phase 1 was delivered two weeks early. Phase 2 extends field data capture to all ten workflows across both shafts.", -9, { seed: 512 }),
    article("news-3", "A note from our CEO on 2027 priorities", "Leadership updates", "Thandiwe Nkosi shares the three priorities for next year.", "Deepen our mining expertise, scale our platforms and invest in our people. Every team will see these priorities reflected in next year's KPI agreements.", -14, { author: "Thandiwe Nkosi", seed: 523 }),
    article("news-4", "Recognition awards 2026: the winners", "Recognition", "Celebrating colleagues who made an exceptional difference this year.", "Congratulations to this year's award winners across delivery, innovation and partnership.", -20, { seed: 534 }),
    article("news-5", "HIMARK Summer Social — save the date", "Events", "Join us on 12 December at the Cradle of Humankind.", "Transport departs from the Sandton office at 08:00. Families welcome.", -25, { audience: "employees", seed: 545 }),
    article("news-6", "Updated Information Security Policy (v3.0)", "Announcements", "Please review and acknowledge the updated policy in LOGIC ONE.", "Version 3.0 introduces mandatory multi-factor authentication and a client data classification scheme.", -2, { audience: "employees", seed: 556 }),
    article("news-7", "HIMARK joins the Minerals Council digital forum", "Company news", "We will contribute to industry guidance on operational technology.", "Our CTO will represent HIMARK on the forum's working group for field data standards.", -40, { seed: 567 }),
    article("news-8", "Draft: Q1 2027 product roadmap", "Company news", "Draft article awaiting review.", "Draft content.", 0, { status: "draft", seed: 578 }),
  ];

  const product = (id: string, name: string, category: Product["category"], description: string, price: number, variants: [string, number][], opts: { employeePrice?: number; employeeOnly?: boolean; seed: number; status?: Product["status"] }): Product => ({
    id,
    orgId: DEMO_ORG_ID,
    name,
    category,
    description,
    price,
    employeePrice: opts.employeePrice ?? null,
    variants: variants.map(([label, stock], i) => ({ id: `${id}-v${i + 1}`, label, stock })),
    images: [img(opts.seed, name), img(opts.seed + 1, `${name} detail`)],
    status: opts.status ?? "published",
    employeeOnly: !!opts.employeeOnly,
    ...stamp(clock, 90),
  });

  const products: Product[] = [
    product("prd-1", "Monolith Hoodie", "Apparel", "Heavyweight cotton hoodie in midnight navy with a tonal teal monolith print.", 899, [["S", 6], ["M", 12], ["L", 9], ["XL", 0]], { employeePrice: 649, seed: 601 }),
    product("prd-2", "Essential Tee", "Apparel", "Organic cotton tee with a small HIMARK wordmark.", 349, [["S", 15], ["M", 20], ["L", 18], ["XL", 7]], { employeePrice: 249, seed: 611 }),
    product("prd-3", "Field Softshell Jacket", "Apparel", "Water-resistant softshell for site visits.", 1499, [["M", 4], ["L", 3], ["XL", 2]], { employeePrice: 1099, seed: 621 }),
    product("prd-4", "Stainless Bottle 750 ml", "Accessories", "Double-walled bottle that keeps drinks cold for 24 hours.", 329, [["Navy", 25], ["White", 10]], { employeePrice: 249, seed: 631 }),
    product("prd-5", "Canvas Tote", "Accessories", "Heavy canvas tote with leather handles.", 279, [["One size", 30]], { seed: 641 }),
    product("prd-6", "A5 Hardcover Notebook", "Work Essentials", "Dot-grid notebook with lay-flat binding.", 189, [["Navy", 40], ["Teal", 12]], { employeePrice: 149, seed: 651 }),
    product("prd-7", "Laptop Sleeve 14\"", "Work Essentials", "Felt-lined sleeve with a magnetic closure.", 549, [["14 inch", 8]], { employeePrice: 429, seed: 661 }),
    product("prd-8", "Desk Charging Stand", "Work Essentials", "Aluminium stand with wireless charging.", 799, [["One size", 0]], { seed: 671 }),
    product("prd-9", "10-Year Anniversary Edition Print", "Limited Editions", "Numbered architectural print celebrating ten years of HIMARK. Employees only.", 1200, [["A2 framed", 5]], { employeePrice: 650, employeeOnly: true, seed: 681 }),
    product("prd-10", "LOGIC ONE Launch Cap", "Limited Editions", "Limited-run cap from the LOGIC ONE launch. Employees only.", 299, [["One size", 14]], { employeePrice: 199, employeeOnly: true, seed: 691 }),
  ];

  const orders: ShopOrder[] = [
    {
      id: "ord-1",
      orgId: DEMO_ORG_ID,
      userId: "u-john",
      lines: [{ productId: "prd-6", variantId: "prd-6-v1", name: "A5 Hardcover Notebook", variant: "Navy", quantity: 2, unitPrice: 149 }],
      total: 298,
      currency: "ZAR",
      status: "demo-confirmed",
      reference: "HM-DEMO-1042",
      ...stamp(clock, 30),
    },
  ];
  const applications: JobApplication[] = [];

  return { exploreConfigs: [config], peopleProfiles: people, cultureItems: culture, vacancies, jobApplications: applications, newsArticles: news, products, shopOrders: orders };
}
