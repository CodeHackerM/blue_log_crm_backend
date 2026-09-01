const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Service = require('../models/Service.model');

dotenv.config();

/*
  Loads the proposal content for SEO and SMO, transcribed from the reference
  quotation documents (seo_quotation.docx / smo_quotation.docx).

  This UPDATES the matching services in place - it adds the proposal block and
  the package target-reach / pricing from those documents, leaving everything
  else on the service untouched.
*/

const SHARED_PRINCIPLES_SEO = [
  { title: 'Transparency & Integrity', description: 'No black-hat shortcuts or hidden tactics. We provide 100% white-hat strategies with complete visibility into every optimization effort.' },
  { title: 'Data-Grounded Precision', description: 'Every action is powered by rigorous analytics, keyword intent mapping, and competitor intelligence rather than speculative trends.' },
  { title: 'Client Growth Focus', description: 'We measure success by your business metrics — qualified lead generation, conversion rate improvements, and sustained ROI.' },
  { title: 'Agile Execution', description: 'Our streamlined, founder-led team structure guarantees swift campaign rollouts, rapid technical adjustments, and direct communication.' },
  { title: 'Long-Term Value', description: 'We build resilient organic assets and technical foundations designed to withstand search engine algorithm updates and compound in value over time.' },
];

const SHARED_PRINCIPLES_SMO = [
  { title: 'Transparency & Integrity', description: 'No artificial bot metrics or misleading growth shortcuts. We focus exclusively on organic, genuine audience engagement.' },
  { title: 'Data-Grounded Precision', description: 'Every post time, graphic template, and hashtag cluster is backed by audience analytics and performance testing.' },
  { title: 'Client Growth Focus', description: 'We measure social media success by brand awareness metrics, profile visits, website click-throughs, and qualified lead generation.' },
  { title: 'Agile Execution', description: 'Our streamlined, founder-led team structure guarantees swift content calendar approvals and rapid trend responses.' },
  { title: 'Long-Term Value', description: 'We build sustainable, high-authority brand assets across social networks that continue to generate engagement over time.' },
];

const ABOUT_BASE =
  'Blue Log Technologies is a premier performance-driven digital agency dedicated to elevating brand authority and accelerating organic growth.';

const CONTENT = {
  SEO: {
    match: ['SEO', 'Search Engine Optimization'],
    proposal: {
      headline: 'Search Engine Optimization (SEO)',
      executiveSummary: [
        "This proposal outlines a comprehensive Search Engine Optimization (SEO) strategy designed to improve your website's search visibility, drive qualified organic traffic, and deliver measurable, long-term growth for your business.",
        "In today's digital landscape, ranking on the first page of search results is no longer optional — it's where your customers are actively searching, comparing, and deciding. A strong SEO foundation ensures your business is visible at the exact moment potential customers are looking for what you offer.",
        'Blue Log Technologies combines technical SEO expertise, data-driven keyword strategy, and content optimization to build sustainable rankings — not quick, short-lived spikes that risk penalties. Our approach is transparent, results-focused, and tailored to your specific industry, audience, and business goals.',
        'This document details our proposed strategy, scope of work, timeline, and investment required to help you achieve stronger search visibility, increased website traffic, and improved conversions over the coming months.',
      ],
      whyChooseUs: [
        { title: 'Data-Driven Strategy, Not Guesswork', description: 'Every recommendation is backed by in-depth keyword research, competitor analysis, and technical audits — not generic checklists or one-size-fits-all templates.' },
        { title: 'Customized SEO for Every Business', description: "We don't apply the same strategy to every client. Your industry, target audience, and goals shape a plan built specifically for you." },
        { title: 'Transparent, Honest Reporting', description: 'You get clear, regular reports on rankings, traffic, and growth — no inflated numbers, no confusing jargon, no hidden metrics.' },
        { title: 'End-to-End Digital Partner', description: 'Beyond SEO, we handle web development, social media management, and digital marketing — so your entire online presence grows in sync, not in silos.' },
        { title: 'Dedicated Point of Contact', description: 'You work directly with our core team, not a rotating cast of account managers — faster communication, quicker turnarounds, real accountability.' },
        { title: 'Google-Compliant, Long-Term Growth', description: 'We never use black-hat tricks or shortcuts that risk penalties. Every strategy is built for sustainable ranking growth that compounds over time.' },
        { title: 'Competitive, Value-Driven Pricing', description: 'As a growing agency, we offer premium-quality SEO service at pricing that makes sense for businesses at every stage.' },
        { title: 'Agile & Responsive Team', description: 'Being a focused, founder-led team means faster decisions, quicker implementation, and more attention to your project than larger agencies can offer.' },
      ],
      aboutText: `${ABOUT_BASE} We blend advanced technical SEO infrastructure, semantic content optimization, and targeted digital strategies to empower businesses to rank higher, capture high-intent traffic, and turn search engine visibility into sustainable revenue.`,
      corePrinciples: SHARED_PRINCIPLES_SEO,
      industries:
        'Our specialized expertise scales across a wide array of competitive verticals, including E-Commerce & Retail, SaaS & Enterprise B2B, Professional Services (Legal, Financial & Consulting), Healthcare, Real Estate, and High-Growth Technology Companies. We tailor every framework to match the unique buyer journeys and search landscapes of each industry.',
      capabilities: [
        'Technical SEO Architecture & Core Web Vitals Optimization',
        'Strategic Keyword Research, Search Intent & Content Gap Analysis',
        'On-Page Optimization, Schema Structured Data & Internal Link Engineering',
        'High-Authority Link Building & Digital PR Campaigns',
        'Local SEO Dominance & Google Business Profile Management',
        'High-Performance Web Development & Conversion Rate Optimization (CRO)',
        'Advanced Analytics, Goal Tracking & Transparent Monthly Reporting',
      ],
      phases: [
        {
          name: 'Phase 1: Setup & Technical Audit',
          activities: ['Technical SEO Audit (Speed, Mobile, Crawlability)', 'Google Analytics & Search Console Setup', 'Competitor Analysis'],
          deliverables: ['Technical SEO Audit Report', 'Competitor & Benchmark Report', 'Keyword Research & Strategy Map'],
        },
        {
          name: 'Phase 2: On-Page Optimization',
          activities: ['Meta Tag updates (Titles, Descriptions, H1-H3)', 'Content optimization & internal linking', 'Schema Markup implementation'],
          deliverables: ['Optimized Meta Tags implemented', 'Updated target pages', 'Structured data schemas implemented'],
        },
        {
          name: 'Phase 3: Off-Page & Content Marketing',
          activities: ['High-quality link acquisition', 'Blog post generation (SEO-optimized articles)', 'Local SEO (Google Business Profile optimization)'],
          deliverables: ['Regular monthly backlinks', 'High-quality guest posts / articles', 'Google Business Profile setup/update'],
        },
        {
          name: 'Phase 4: Tracking & Reporting',
          activities: ['Monthly ranking reports', 'Traffic & Conversion tracking', 'Strategic review meetings'],
          deliverables: ['Detailed Monthly Performance Report', 'Next-month action plan'],
        },
      ],
      packagesIntro:
        'Choose the plan that matches your business objectives. We offer tailored one-time packages designed for different growth stages:',
      companyFacts: [
        { title: '6+ Years', description: 'Building organic search visibility' },
        { title: '120+', description: 'Projects delivered end to end' },
        { title: '92%', description: 'Clients who renew with us' },
        { title: '100%', description: 'White-hat, Google-compliant work' },
      ],
      keyObjectives: [
        'Lift qualified organic traffic from search engines within the first three months of work going live.',
        'Move the agreed priority keywords onto page one for the locations that matter to your business.',
        'Fix every technical issue that currently blocks Google from crawling, rendering and indexing your pages.',
        'Turn existing traffic into enquiries by improving page intent match, page speed and on-page calls to action.',
        'Build a durable backlink and content foundation that keeps compounding after the engagement ends.',
        'Give you a single, honest monthly report that shows exactly what changed and what it produced.',
      ],
      approach: [
        { title: 'Discover', description: 'We start with a full technical crawl, an analytics and Search Console review, and a competitor teardown. Nothing is proposed until we know what is actually holding the site back.' },
        { title: 'Prioritise', description: 'Findings are ranked by impact against effort, so the fixes that move rankings fastest are scheduled first instead of being buried in a 60-page audit.' },
        { title: 'Implement', description: 'We execute the technical fixes, on-page optimisation and structured data ourselves, coordinating with your developers where production access is restricted.' },
        { title: 'Amplify', description: 'Content and off-page work runs continuously once the foundation is clean: publishing, digital PR and earned links from genuinely relevant domains.' },
        { title: 'Measure & Adapt', description: 'Every month we compare movement against the agreed metrics, retire what is not working, and put the budget behind what is.' },
      ],
      featureGroups: [
        {
          title: 'Technical SEO Foundation',
          items: [
            'Full-site crawl and index coverage audit',
            'Core Web Vitals and page speed optimisation',
            'Mobile usability and responsive rendering fixes',
            'XML sitemap and robots.txt configuration',
            'Canonicalisation and duplicate content resolution',
            'Crawl budget and site architecture cleanup',
            'HTTPS, redirect chain and 404 remediation',
            'JavaScript rendering and hydration checks',
          ],
        },
        {
          title: 'Keyword & Content Strategy',
          items: [
            'Search intent mapping across the buyer journey',
            'Priority keyword set agreed with you up front',
            'Content gap analysis against direct competitors',
            'Topic clusters and pillar page planning',
            'SEO-optimised blog and landing page copy',
            'Existing content refresh and consolidation',
            'Internal link architecture and anchor planning',
            'Editorial calendar aligned to your sales cycle',
          ],
        },
        {
          title: 'On-Page & Structured Data',
          items: [
            'Title, meta description and heading rewrites',
            'Schema markup for the relevant entity types',
            'Image compression, alt text and file naming',
            'FAQ and breadcrumb structured data',
            'Open Graph and social preview tags',
            'Conversion-focused on-page CTA placement',
          ],
        },
        {
          title: 'Off-Page Authority & Local',
          items: [
            'Manual, relevance-first link prospecting',
            'Guest placements on genuine industry publications',
            'Toxic backlink review and disavow where needed',
            'Google Business Profile setup and optimisation',
            'Local citation building and NAP consistency',
            'Review generation guidance for local rankings',
          ],
        },
        {
          title: 'Analytics & Reporting',
          items: [
            'GA4 and Search Console configuration',
            'Goal, event and conversion tracking setup',
            'Rank tracking across the agreed keyword set',
            'Monthly performance report in plain English',
            'Quarterly strategy review call',
            'Live dashboard access for your team',
          ],
        },
      ],
      team: [
        { role: 'SEO Lead', focus: 'Owns the strategy, the keyword set and your monthly review call.' },
        { role: 'Technical Specialist', focus: 'Crawlability, Core Web Vitals, schema and everything under the hood.' },
        { role: 'Content Strategist', focus: 'Intent mapping, briefs, editorial calendar and on-page copy.' },
        { role: 'Outreach Manager', focus: 'Link prospecting, digital PR and publisher relationships.' },
        { role: 'Analytics Analyst', focus: 'Tracking setup, reporting and the numbers behind every decision.' },
      ],
      successMetrics: [
        { metric: 'Organic sessions', target: '+40% in 6 months', measuredBy: 'Google Analytics 4, organic channel' },
        { metric: 'Priority keywords on page one', target: '60% of the agreed set', measuredBy: 'Weekly rank tracking report' },
        { metric: 'Indexed pages without errors', target: '95%+', measuredBy: 'Search Console coverage report' },
        { metric: 'Core Web Vitals passing', target: 'All three, on mobile', measuredBy: 'PageSpeed Insights field data' },
        { metric: 'Referring domains gained', target: 'Per package allocation', measuredBy: 'Backlink audit, monthly' },
        { metric: 'Organic enquiries', target: 'Baselined in month one', measuredBy: 'GA4 goal and form tracking' },
      ],
      technicalSpecs: [
        {
          title: 'Audit & Crawl Tooling',
          items: ['Screaming Frog SEO Spider', 'Google Search Console', 'Google Analytics 4', 'PageSpeed Insights / Lighthouse'],
        },
        {
          title: 'Research & Tracking',
          items: ['Keyword volume and difficulty research', 'Competitor visibility benchmarking', 'Daily rank tracking', 'SERP feature monitoring'],
        },
        {
          title: 'Implementation Standards',
          items: ['Schema.org JSON-LD markup', 'Semantic HTML5 heading structure', 'Core Web Vitals budgets per template', 'Accessible, descriptive anchor text'],
        },
        {
          title: 'Reporting Stack',
          items: ['Looker Studio live dashboard', 'Monthly PDF performance summary', 'Change log of every edit shipped', 'Quarterly strategy deck'],
        },
      ],
      deliverables: [
        'Technical SEO audit report with prioritised fixes',
        'Competitor and benchmark analysis',
        'Approved priority keyword set and intent map',
        'Optimised titles, meta descriptions and headings',
        'Schema markup deployed across relevant templates',
        'Content briefs and published SEO articles',
        'Google Business Profile setup or cleanup',
        'Backlink acquisition report per month',
        'GA4 and Search Console configured with goals',
        'Live reporting dashboard your team can open any time',
        'Monthly performance report and next-month plan',
        'Full change log of everything shipped',
      ],
      timeline: [
        {
          stage: 'Week 1 - 2: Discovery & Audit',
          duration: '2 weeks',
          milestones: ['Kickoff call and access handover', 'Technical crawl and audit complete', 'Competitor benchmark delivered', 'Priority keyword set signed off'],
        },
        {
          stage: 'Week 3 - 5: Technical & On-Page',
          duration: '3 weeks',
          milestones: ['Critical technical fixes shipped', 'Core Web Vitals work complete', 'Meta and heading rewrites live', 'Schema markup deployed'],
        },
        {
          stage: 'Week 6 - 10: Content & Authority',
          duration: '5 weeks',
          milestones: ['First content batch published', 'Internal link structure reworked', 'Outreach campaign live', 'Google Business Profile optimised'],
        },
        {
          stage: 'Week 11 onward: Measure & Scale',
          duration: 'Ongoing',
          milestones: ['First full performance report', 'Strategy review call', 'Next-quarter roadmap agreed'],
        },
      ],
      paymentMilestones: [
        { stage: 'On acceptance', percentage: '50%', trigger: 'Signed proposal received, project slot reserved and kickoff scheduled' },
        { stage: 'Mid-engagement', percentage: '25%', trigger: 'Technical and on-page phase signed off' },
        { stage: 'On completion', percentage: '25%', trigger: 'Final reports delivered and handover call complete' },
      ],
      addOns: [
        { name: 'Additional keyword cluster', price: 3000, unit: 'per 10 keywords', description: 'Extends research, tracking and on-page work to a further set of target terms.' },
        { name: 'Content writing', price: 1500, unit: 'per article', description: 'Researched, SEO-optimised long-form article of 1,200 to 1,500 words, ready to publish.' },
        { name: 'Premium link placement', price: 5000, unit: 'per placement', description: 'Editorial placement on a vetted, high-authority publication in your industry.' },
        { name: 'Conversion rate audit', price: 8000, unit: 'one time', description: 'Heatmap and funnel review of your top landing pages with a prioritised fix list.' },
        { name: 'Multilingual SEO', price: 12000, unit: 'per language', description: 'Hreflang setup, translated metadata and localised keyword research for one extra language.' },
      ],
      supportPlan: [
        { title: '30-Day Post-Handover Support', description: 'Any issue traced back to work we shipped is fixed at no cost for thirty days after the engagement closes.' },
        { title: 'Retained Monthly Option', description: 'Continue with ongoing content, outreach and reporting on a rolling monthly retainer, cancellable with 30 days notice.' },
        { title: 'Algorithm Update Watch', description: 'If a core Google update moves your rankings during a retainer, we run a diagnostic and a recovery plan at no extra charge.' },
        { title: 'Direct Access', description: 'A shared channel with your SEO lead. No ticket queue, no account manager relay, replies within one working day.' },
      ],
      caseStudies: [
        {
          title: 'Regional manufacturing supplier',
          industry: 'B2B Industrial',
          challenge: 'A 400-page catalogue site with almost nothing indexed, no schema, and enquiries arriving only through paid ads.',
          solution: 'Rebuilt the crawl paths and sitemap, added product schema, consolidated 90 thin pages and published 12 intent-led category guides.',
          result: 'Indexed pages up from 61 to 380 and organic enquiries overtaking paid within five months.',
        },
        {
          title: 'Multi-clinic healthcare group',
          industry: 'Healthcare',
          challenge: 'Six locations competing with each other in local search, with inconsistent listings and no location pages.',
          solution: 'Built distinct location pages, cleaned every citation, restructured Google Business Profiles and set up review generation.',
          result: 'Map pack visibility for all six clinics and a 2.3x rise in direction requests.',
        },
        {
          title: 'D2C lifestyle brand',
          industry: 'E-Commerce',
          challenge: 'Fast growth on social but almost no organic search traffic, and a storefront failing Core Web Vitals on mobile.',
          solution: 'Shipped a performance pass on the storefront templates, fixed faceted-navigation crawl waste and built a blog-to-product internal link model.',
          result: 'Mobile Core Web Vitals passing across all templates and organic revenue up 68% year on year.',
        },
      ],
      faqs: [
        { question: 'How soon will we see results?', answer: 'Technical and on-page gains usually show within four to six weeks. Meaningful ranking and traffic movement typically lands between month three and month six, depending on how competitive your terms are and how much authority the domain already has.' },
        { question: 'Do you guarantee first-page rankings?', answer: 'No, and you should be cautious of anyone who does. Google does not sell or promise placement. What we do commit to is the scope in this document, the metrics on the success page, and full transparency about what is and is not working.' },
        { question: 'Will you need access to our website?', answer: 'Yes. We need CMS access, Google Analytics, Google Search Console and, where relevant, hosting or DNS. If your policy does not allow direct access, we deliver change specifications to your developers instead and verify each release.' },
        { question: 'What happens if we stop after the engagement?', answer: 'Everything shipped stays yours: the technical fixes, the content, the schema, the profiles and the reporting setup. Rankings tend to hold for a while and then drift as competitors keep publishing, which is why most clients continue on a retainer.' },
        { question: 'Do you use paid links or private blog networks?', answer: 'Never. Every link is earned through outreach, digital PR or genuine editorial placement. Paid link schemes carry real penalty risk and we will not put your domain in that position.' },
        { question: 'Who writes the content?', answer: 'Our content strategist writes the briefs and our writers produce the drafts. You get review and approval on everything before it goes live, and subject-matter input from your team makes the output noticeably stronger.' },
        { question: 'How do you report progress?', answer: 'A live dashboard you can open any time, plus a monthly report in plain English covering what changed, what it produced, and what is planned next. No vanity metrics.' },
        { question: 'Can we change the keyword set later?', answer: 'Yes. The set is reviewed at every quarterly strategy call, and terms can be swapped as your offering or market shifts, within the package allocation.' },
      ],
      assumptions: [
        'Access to the website CMS, hosting, analytics and Search Console is provided within the first week.',
        'A named person on your side can approve content and technical changes within three working days.',
        'The site runs on a platform that allows editing of metadata, headings, URLs and structured data.',
        'Existing brand guidelines, product information and imagery are made available where content is required.',
        'Any third-party developer involved will action agreed changes within the schedule.',
        'The domain carries no active manual penalty from Google at the time of engagement.',
      ],
      exclusions: [
        'Paid search, paid social and any advertising spend or management.',
        'Website redesign or new template development beyond the SEO fixes listed in scope.',
        'Content translation or localisation, unless taken as an add-on.',
        'Third-party tool, plugin or premium theme licences.',
        'Content volume beyond the quantity stated in the selected package.',
        'Recovery from penalties or link damage caused by work done before this engagement, quoted separately after a diagnostic.',
        'Hosting, domain renewal, CDN and email service charges.',
      ],
      acceptanceNote:
        'By signing below, the client confirms acceptance of the scope, timeline, pricing, assumptions and exclusions set out in this proposal. Work begins once the signed acceptance sheet and the first invoice payment are received, and the quoted pricing holds only until the validity date shown on the cover.',
      termsAndConditions: [
        { title: 'Payment Terms', description: '50% advance payment upon agreement acceptance, and 50% upon project completion.' },
        { title: 'Scope & Execution', description: 'Deliverables will be executed according to the agreed project timeline. Any additional requirements outside the selected package scope will be quoted separately.' },
        { title: 'Deliverables & Reporting', description: 'Comprehensive technical, on-page optimization, and audit reports are provided upon package completion.' },
        { title: 'Validity', description: 'This proposal and pricing quotation remain valid for 30 days from the date of issuance.' },
      ],
      validityDays: 30,
    },
    packages: [
      { name: 'Starter SEO', targetReach: 'Local / 5 keywords', price: 15000, billingCycle: 'One Time',
        features: ['Basic technical audit & fixes', 'Meta tag optimizations', 'On-page content optimization', 'Initial strategy & audit report'] },
      { name: 'Growth SEO', targetReach: 'Regional / 15 keywords', price: 25000, billingCycle: 'One Time', isPopular: true,
        features: ['Premium technical & speed tweaks', 'Core page optimizations', 'Content & Keyword Optimization', 'High-quality backlink strategy', 'Detailed strategy review'] },
      { name: 'Enterprise SEO', targetReach: 'National / 40+ keywords', price: 50000, billingCycle: 'One Time',
        features: ['Advanced technical SEO & custom schemas', 'Complete site architecture optimization', 'Comprehensive content & link building', 'Full CRO & Competitor Benchmarking', 'Dedicated Account Manager'] },
    ],
  },

  SMO: {
    match: ['SMO', 'Social Media'],
    proposal: {
      headline: 'Social Media Optimization (SMO)',
      executiveSummary: [
        'This proposal outlines a strategic Social Media Optimization (SMO) strategy designed to enhance your brand presence, cultivate an active social community, and convert social engagement into measurable business opportunities.',
        "In today's hyper-connected marketplace, social media channels are often the first touchpoint prospective clients evaluate. A professionally managed social presence builds immediate credibility, reinforces brand value, and keeps your business top-of-mind.",
        'Blue Log Technologies combines creative visual storytelling, data-backed hashtag architectures, and strategic posting schedules across key social platforms (Instagram, Facebook, LinkedIn). We turn passive viewers into loyal brand advocates.',
        "This document outlines our core SMO methodology, scope of work, monthly package options, and investment details to accelerate your brand's digital reach over the coming months.",
      ],
      whyChooseUs: [
        { title: 'Custom Graphic & Motion Design', description: 'High-quality visual graphics, custom carousel designs, and engaging Short/Reel video edits aligned with your brand guidelines.' },
        { title: 'Platform-Tailored Content Strategy', description: 'We craft distinct content frameworks for Instagram, Facebook, and LinkedIn to match the specific user expectations of each channel.' },
        { title: 'Data-Backed Hashtag Architecture', description: 'Targeted hashtag research and trending sound integrations to maximize reach and drive non-follower organic discovery.' },
        { title: 'Active Community Engagement', description: 'Proactive response monitoring, audience interaction, and group outreach to foster an active, loyal brand community.' },
        { title: 'Transparent Monthly Analytics', description: 'Detailed performance reports tracking reach, impressions, follower growth, top-performing posts, and actionable insights.' },
        { title: 'Founder-Led Agile Team', description: 'Direct communication with our creative and strategic leads for fast approvals, quick turnarounds, and creative agility.' },
        { title: 'Value-Driven Competitive Pricing', description: 'Flexible multi-tiered packages providing enterprise-grade design and management at accessible price points.' },
        { title: 'End-to-End Digital Ecosystem', description: 'Seamless integration across your web development, SEO, domain management, and social media presence under one agency.' },
      ],
      aboutText: `${ABOUT_BASE} We blend advanced social media optimization, graphic design, and technical digital strategies to empower businesses to build commanding online presences, capture high-intent traffic, and turn digital visibility into sustainable revenue.`,
      corePrinciples: SHARED_PRINCIPLES_SMO,
      industries:
        'Our specialized expertise scales across a wide array of competitive verticals, including E-Commerce & Retail, SaaS & Enterprise B2B, Professional Services (Legal, Financial & Consulting), Healthcare & Wellness, Real Estate, and High-Growth Consumer Brands.',
      capabilities: [
        'Social Media Optimization (SMO) & Profile Branding',
        'Creative Graphic Design & Custom Carousel Posts',
        'Short-Form Video / Reel Editing & Motion Graphics',
        'Targeted Hashtag Research & Audience Growth Strategy',
        'Community Management & Audience Engagement',
        'Technical SEO Architecture & Website Optimization',
        'Custom Software, Web & Mobile Application Engineering',
      ],
      phases: [
        {
          name: 'Phase 1: Setup & Audit',
          activities: ['Social profile audit & bio optimization', 'Brand visual template creation (colors/fonts)', 'Competitor & industry benchmark analysis'],
          deliverables: ['Optimized Social Media Bios', 'Custom Cover Banner & Highlights', 'Monthly Content Strategy Blueprint'],
        },
        {
          name: 'Phase 2: Content Creation',
          activities: ['Professional graphic post design', 'Short video / Reel editing & caption writing', 'Content calendar generation & client approval'],
          deliverables: ['High-resolution Graphic & Carousel Posts', 'Edited Short Videos / Reels', 'Approved Monthly Content Calendar'],
        },
        {
          name: 'Phase 3: Publishing & Growth',
          activities: ['Peak-time content scheduling & publishing', 'Hashtag research & keyword tag optimization', 'Active comment monitoring & community replies'],
          deliverables: ['Scheduled & Published Posts', 'Targeted Hashtag Sets', 'Consistent Social Presence'],
        },
        {
          name: 'Phase 4: Tracking & Reporting',
          activities: ['Reach, impressions & engagement tracking', 'Audience growth & top post analysis', 'Monthly strategy review & next-month roadmap'],
          deliverables: ['Comprehensive Monthly Analytics Report', 'Performance Breakdown & Action Plan'],
        },
      ],
      packagesIntro:
        'Select the Social Media Optimization package that aligns best with your brand objectives and growth targets:',
      companyFacts: [
        { title: '6+ Years', description: 'Running brand social accounts' },
        { title: '3,000+', description: 'Creatives designed and shipped' },
        { title: '95%', description: 'Calendars approved first time' },
        { title: '0', description: 'Bought followers, ever' },
      ],
      keyObjectives: [
        'Turn your profiles into a credible, on-brand first impression for anyone who checks you out before buying.',
        'Publish consistently on a calendar you approve in advance, so nothing goes out unplanned.',
        'Grow reach among non-followers through short-form video, sound trends and researched hashtag sets.',
        'Convert attention into profile visits, website clicks and direct enquiries, not just likes.',
        'Build a reusable visual template system your brand keeps, whoever runs the accounts later.',
        'Report honestly every month on what worked, what did not, and what changes next.',
      ],
      approach: [
        { title: 'Audit & Position', description: 'We review every existing profile, the competitor set and the audience you actually want, then fix bios, highlights and visual identity before a single new post goes out.' },
        { title: 'Design The System', description: 'Rather than one-off graphics, we build a template system: colours, type, layouts and motion presets that keep every future post recognisably yours.' },
        { title: 'Plan The Month', description: 'A full content calendar goes to you five days before the month starts. You see every caption, graphic and video concept before anything is scheduled.' },
        { title: 'Publish & Engage', description: 'Posts go out at researched peak times. Comments, DMs and mentions are monitored so the community stays warm instead of going quiet between posts.' },
        { title: 'Review & Double Down', description: 'Each month we look at what actually earned reach and enquiries, retire the formats that did not, and put more of the calendar behind the ones that did.' },
      ],
      featureGroups: [
        {
          title: 'Profile & Brand Setup',
          items: [
            'Bio rewrite with a clear value proposition',
            'Profile and cover imagery sized per platform',
            'Story highlight covers and structure',
            'Link-in-bio landing setup',
            'Brand colour, type and layout template kit',
            'Pinned post and featured section strategy',
          ],
        },
        {
          title: 'Content Production',
          items: [
            'Custom static graphic posts',
            'Multi-slide carousel designs',
            'Short-form video and Reel editing',
            'Motion graphics and animated text',
            'Caption writing with a consistent brand voice',
            'Platform-native resizing for each channel',
            'Festival, launch and campaign creatives',
            'Story sets to support each post',
          ],
        },
        {
          title: 'Distribution & Growth',
          items: [
            'Researched hashtag sets per content pillar',
            'Trending audio selection and timing',
            'Peak-time scheduling per platform',
            'Cross-posting adapted per channel',
            'Collaboration and tagging strategy',
            'Follower growth tracking against a baseline',
          ],
        },
        {
          title: 'Community Management',
          items: [
            'Daily comment and mention monitoring',
            'Response guidelines in your brand voice',
            'DM triage and enquiry handover to your team',
            'Negative comment and escalation protocol',
            'Relevant group and community participation',
          ],
        },
        {
          title: 'Measurement',
          items: [
            'Reach, impressions and engagement tracking',
            'Follower growth and audience demographics',
            'Top and bottom performing post analysis',
            'Website click and profile visit tracking',
            'Monthly report with a next-month plan',
          ],
        },
      ],
      team: [
        { role: 'Social Strategist', focus: 'Owns the content pillars, the calendar and your monthly review.' },
        { role: 'Graphic Designer', focus: 'Template system, static posts, carousels and campaign creatives.' },
        { role: 'Video Editor', focus: 'Reels, shorts, motion graphics and sound selection.' },
        { role: 'Copywriter', focus: 'Captions, hooks and brand voice consistency across channels.' },
        { role: 'Community Manager', focus: 'Comments, DMs, mentions and enquiry handover.' },
      ],
      successMetrics: [
        { metric: 'Accounts reached', target: '+50% in 3 months', measuredBy: 'Native platform insights' },
        { metric: 'Non-follower reach share', target: '40%+ of total', measuredBy: 'Reels and post insights' },
        { metric: 'Engagement rate', target: '3%+ per post', measuredBy: 'Engagements divided by reach' },
        { metric: 'Profile visits', target: 'Baselined in month one', measuredBy: 'Native platform insights' },
        { metric: 'Website clicks from social', target: 'Tracked monthly', measuredBy: 'GA4 social channel report' },
        { metric: 'Posting consistency', target: '100% of calendar shipped', measuredBy: 'Scheduling tool audit' },
      ],
      technicalSpecs: [
        {
          title: 'Design Output',
          items: ['1080x1350 static and carousel posts', '1080x1920 vertical video', 'Source files handed over on request', 'Brand template kit in editable format'],
        },
        {
          title: 'Video Production',
          items: ['Up to 60 second short-form edits', 'Subtitles burned in for silent viewing', 'Licensed or platform-native audio only', 'Two revision rounds per video'],
        },
        {
          title: 'Publishing Stack',
          items: ['Scheduled through a managed publishing tool', 'Platform-native posting where the API requires it', 'Approval workflow before anything goes live', 'Backup calendar shared with your team'],
        },
        {
          title: 'Reporting',
          items: ['Monthly analytics report', 'Post-level performance breakdown', 'Audience demographic snapshot', 'Next-month content direction'],
        },
      ],
      deliverables: [
        'Audited and optimised profiles on every managed platform',
        'Brand visual template kit you keep',
        'Approved monthly content calendar',
        'All graphic posts and carousels in source and export format',
        'All edited short-form videos and Reels',
        'Captions and researched hashtag sets',
        'Story highlight covers and structure',
        'Community response guidelines in your brand voice',
        'Monthly analytics report with a next-month plan',
        'Full content archive handed over at the end of the engagement',
      ],
      timeline: [
        {
          stage: 'Week 1: Audit & Setup',
          duration: '1 week',
          milestones: ['Kickoff call and asset handover', 'Profile audit complete', 'Bios, covers and highlights optimised', 'Brand template kit approved'],
        },
        {
          stage: 'Week 2: First Calendar',
          duration: '1 week',
          milestones: ['Content pillars agreed', 'Month one calendar submitted', 'Client approval on captions and creatives'],
        },
        {
          stage: 'Week 3 onward: Publish & Engage',
          duration: 'Ongoing, monthly',
          milestones: ['Posts published on schedule', 'Daily community monitoring live', 'Mid-month performance check'],
        },
        {
          stage: 'End of each month: Review',
          duration: 'Monthly',
          milestones: ['Analytics report delivered', 'Strategy call held', 'Next-month calendar submitted five days ahead'],
        },
      ],
      paymentMilestones: [
        { stage: 'Month one, on acceptance', percentage: '100%', trigger: 'Signed proposal received, covering setup and the first month of management' },
        { stage: 'Each following month', percentage: '100%', trigger: 'Invoiced in advance on the 1st, due within 7 days' },
        { stage: 'Add-on work', percentage: 'As quoted', trigger: 'Billed alongside the month it is delivered in' },
      ],
      addOns: [
        { name: 'Extra Reel or short video', price: 1200, unit: 'per video', description: 'One additional edited short-form video beyond the package allocation, with subtitles and sound.' },
        { name: 'On-location shoot', price: 15000, unit: 'per day', description: 'Half or full day of photo and video capture at your premises, including a shot list and raw footage handover.' },
        { name: 'Additional platform', price: 3000, unit: 'per month', description: 'Adds one more managed channel, including resizing, scheduling and community monitoring.' },
        { name: 'Paid campaign management', price: 8000, unit: 'per month', description: 'Setup, targeting and optimisation of paid social campaigns. Ad spend is billed separately by the platform.' },
        { name: 'Influencer coordination', price: 10000, unit: 'per campaign', description: 'Creator shortlisting, outreach, brief writing and delivery tracking for one campaign.' },
      ],
      supportPlan: [
        { title: 'Rolling Monthly Terms', description: 'After the recommended three-month runway the engagement continues month to month, cancellable with 30 days written notice.' },
        { title: 'Content Archive Handover', description: 'Every graphic, video and caption produced during the engagement is handed over in editable form when we finish.' },
        { title: 'Crisis Response', description: 'If a post or comment thread escalates, we pause the calendar, escalate to you the same day and manage the response with you.' },
        { title: 'Direct Access', description: 'A shared channel with your social strategist for approvals and urgent changes, with replies within one working day.' },
      ],
      caseStudies: [
        {
          title: 'Boutique fitness studio',
          industry: 'Health & Wellness',
          challenge: 'Posting irregularly from a phone, no visual consistency, and almost all reach coming from existing followers.',
          solution: 'Built a template system, moved to three Reels a week around a member-story format, and rebuilt the bio and highlight structure.',
          result: 'Non-follower reach rose from 12% to 47% of total, with class enquiries arriving through DMs weekly.',
        },
        {
          title: 'Regional jewellery retailer',
          industry: 'Retail',
          challenge: 'Strong in-store footfall but a social presence that looked nothing like the brand experience.',
          solution: 'Ran a product-led carousel format alongside behind-the-craft video, with festival campaign creatives planned a month ahead.',
          result: 'Follower growth of 3.1x over two quarters and a measurable lift in website traffic from social.',
        },
        {
          title: 'B2B software company',
          industry: 'SaaS',
          challenge: 'LinkedIn treated as a press release channel, with negligible engagement and no inbound from social.',
          solution: 'Shifted to a founder-voice posting model with carousel explainers and a weekly customer-problem series.',
          result: 'Engagement rate up more than 5x and a consistent stream of inbound demo requests attributed to LinkedIn.',
        },
      ],
      faqs: [
        { question: 'Who approves the content before it goes out?', answer: 'You do. The full calendar, including captions and creatives, reaches you five days before the month begins. Nothing is published without your sign-off.' },
        { question: 'Do we need to supply photos and videos?', answer: 'Raw brand assets, product shots and any footage you have make the output considerably stronger. Where you have none, we work with stock and design-led formats, and an on-location shoot can be added.' },
        { question: 'How many revisions do we get?', answer: 'Two revision rounds per creative and per video are included. Beyond that, further rounds are quoted at the add-on rate.' },
        { question: 'Will you buy followers or engagement?', answer: 'No. Every follower and every interaction is organic. Bought engagement destroys reach on every major platform and we will not do it.' },
        { question: 'What if a post gets negative comments?', answer: 'We monitor daily, respond within your agreed guidelines for routine criticism, and escalate anything serious to you the same day before replying.' },
        { question: 'Can we change platforms mid-engagement?', answer: 'Yes. Swapping one managed platform for another is free at any month boundary. Adding a platform is available as an add-on.' },
        { question: 'Do we own the designs?', answer: 'Yes. All creatives and the template kit are yours, handed over in editable form at the end of the engagement or on request during it.' },
        { question: 'Why the three-month recommendation?', answer: 'Organic social compounds. The first month is setup and calibration, the second establishes rhythm, and the third is usually where reach and enquiries move meaningfully. Shorter runs rarely show the format what it can do.' },
      ],
      assumptions: [
        'Admin access to every managed social account is provided in the first week.',
        'A named approver on your side signs off the monthly calendar within three working days.',
        'Brand guidelines, logo files, product information and any available imagery are shared at kickoff.',
        'Product or service information needed for captions is supplied on request.',
        'Enquiries handed over from DMs are followed up by your sales team.',
        'Platform policies and API access remain unchanged during the engagement.',
      ],
      exclusions: [
        'Advertising spend on any platform, which is billed directly to you by the platform.',
        'Paid campaign management, unless taken as an add-on.',
        'Photography and videography shoots, unless taken as an add-on.',
        'Influencer or creator fees and product seeding costs.',
        'Content volume beyond the quantity stated in the selected package.',
        'Website design, landing page development and email marketing.',
        'Stock footage, premium font or music licences beyond standard platform audio.',
      ],
      acceptanceNote:
        'By signing below, the client confirms acceptance of the scope, monthly deliverable quantities, pricing, assumptions and exclusions set out in this proposal. The first month is invoiced on acceptance and management begins once payment is received. The quoted pricing holds only until the validity date shown on the cover.',
      termsAndConditions: [
        { title: 'Billing & Retainer', description: 'Monthly retainers are billed in advance on the 1st of every month.' },
        { title: 'Content Calendar Approval', description: 'Content calendars and graphic drafts are submitted 5 days prior to the start of each month for client review and approval.' },
        { title: 'Client Assets', description: 'Client agrees to provide raw photos, product videos, and brand guidelines necessary for high-quality content production.' },
        { title: 'Contract Duration', description: 'Minimum 3-month commitment recommended to establish organic social momentum, continuing month-to-month thereafter.' },
        { title: 'Validity', description: 'This proposal and pricing quotation remain valid for 30 days from the date of issuance.' },
      ],
      validityDays: 30,
    },
    packages: [
      { name: 'Starter SMO', targetReach: '2 Platforms (e.g. Insta & FB)', price: 4000, billingCycle: 'Monthly',
        features: ['3 Edited Short Videos / Reels / month', '8 Custom Graphic Posts / month', 'Profile Bio & Highlights Setup', 'Targeted Hashtag Research', 'Content Scheduling & Publishing', 'Monthly Performance Report'] },
      { name: 'Growth SMO', targetReach: '3 Platforms (Insta, FB, LinkedIn)', price: 10000, billingCycle: 'Monthly', isPopular: true,
        features: ['7 Edited Short Videos / Reels / month', '15 Custom Graphic Posts / month', 'Custom Carousel Slide Designs', 'Community Engagement & Comment Monitoring', 'Monthly Strategy Call & Analytics Report'] },
      { name: 'Enterprise SMO', targetReach: '4 Platforms (Insta, FB, LinkedIn, X)', price: 25000, billingCycle: 'Monthly',
        features: ['12 Premium Video Reels / Shorts / month', '25 Custom Graphic & Carousel Posts / month', 'Brand Story & Highlight Management', 'Active Community & Group Engagement', 'Dedicated Account Manager & Bi-weekly Review'] },
    ],
  },
};

/*
  Company-level proposal content. None of this is service-specific - it is the
  same story about Blue Log whichever service is being quoted - so any service
  without its own bespoke block gets this as a starting point. Edit per service
  where the detail matters (scope, timeline, deliverables, metrics).
*/
const sharedProposal = (serviceName) => ({
  headline: serviceName,
  executiveSummary: [
    `This proposal sets out how Blue Log Technologies would deliver ${serviceName} for your business: what gets built, who builds it, how long it takes, and what it costs.`,
    'We have written it to be read end to end rather than skimmed for a number. The scope section says exactly what is included, the assumptions and exclusions say plainly what is not, and the payment schedule ties money to delivered work rather than to dates on a calendar.',
    'Everything quoted here is fixed for the validity period on the cover. If your requirements change during the engagement, we re-quote the difference in writing before any additional work starts - there are no surprise line items at the end.',
    'If any part of this document does not match what you had in mind, tell us and we will revise it. A proposal you have to reinterpret is a project that goes wrong later.',
  ],
  keyObjectives: [
    `Deliver ${serviceName} to the scope agreed in this document, on the timeline set out below.`,
    'Give you a single named point of contact who knows your project, rather than a rotating support queue.',
    'Keep you informed with a regular written update, so progress is never a mystery between milestones.',
    'Hand over working, documented output that your own team or another vendor could pick up without us.',
    'Finish without loose ends: no half-configured tools, no undocumented decisions, no orphaned accounts.',
  ],
  whyChooseUs: [
    { title: 'One Team, End To End', description: 'Web, software, SEO, social and branding sit under one roof. You are not coordinating three vendors who each blame the other two.' },
    { title: 'Founder-Led, Not Layered', description: 'You talk to the people doing the work. Decisions land in hours, not after a chain of account managers has forwarded your email.' },
    { title: 'Written Scope, Written Changes', description: 'What is in and what is out is stated here in plain language. Anything extra is quoted and approved in writing before we build it.' },
    { title: 'You Own Everything', description: 'Code, designs, accounts, content and credentials are yours from day one and handed over in full at the end. No hostage licensing.' },
    { title: 'Honest Reporting', description: 'You get the real numbers, including the ones that are not moving yet. We would rather explain a slow month than dress it up.' },
    { title: 'Priced For Growing Businesses', description: 'Our overheads are deliberately low, which is why this quote is what it is. You are paying for the work, not for an office.' },
  ],
  aboutText:
    'Blue Log Technologies is a digital products and marketing company based in Madurai, working with businesses across India. We build websites, enterprise software and mobile applications, and we run the search, social and branding work that brings people to them. Our clients tend to be organisations that have outgrown a freelancer but do not want the cost and distance of a large agency.',
  companyFacts: [
    { title: 'Madurai', description: 'Where we are based' },
    { title: 'End To End', description: 'Build and marketing' },
    { title: 'In-House', description: 'No outsourced delivery' },
    { title: '100%', description: 'Client-owned output' },
  ],
  corePrinciples: [
    { title: 'Say What Is Included', description: 'Scope, assumptions and exclusions are written down before work starts. Ambiguity in a proposal always becomes an argument later.' },
    { title: 'Bill Against Delivery', description: 'Payments are tied to work you can see and check, not to arbitrary dates. If a milestone slips on our side, the invoice waits.' },
    { title: 'Build For Handover', description: 'Everything is documented and structured so someone else could take it over. We want you to stay because the work is good, not because leaving is painful.' },
    { title: 'No Vanity Metrics', description: 'We report the numbers that affect your business. Impressions that lead nowhere do not go in the monthly report as if they were results.' },
    { title: 'Answer Quickly', description: 'A message on a working day gets a reply on that working day, even if the reply is only that we are looking into it.' },
  ],
  industries:
    'We work across retail and e-commerce, healthcare and clinics, education and training institutions, real estate, professional services such as legal and financial firms, manufacturing and industrial suppliers, hospitality, and early-stage technology companies. The delivery approach is the same everywhere; the research, content and integrations are tailored to how your particular market buys.',
  capabilities: [
    'Website Design & Development',
    'Enterprise Software (ERP, CRM, LMS, HMS, HRM)',
    'Mobile Application Development',
    'Search Engine Optimisation & Local SEO',
    'Social Media Management & Content Production',
    'Performance Marketing & Paid Campaigns',
    'Brand Identity & Creative Design',
    'Hosting, Domain & Ongoing Technical Support',
  ],
  approach: [
    { title: 'Discover', description: 'A kickoff session to pin down requirements, constraints, existing systems and who signs off on what. We write it up and send it back for confirmation before anything is built.' },
    { title: 'Plan', description: 'Scope is broken into the phases listed later in this document, each with its own deliverable. You know what you are getting at the end of every phase before it starts.' },
    { title: 'Build', description: 'Work happens in visible increments. You see progress as it lands rather than waiting for one big reveal at the end, which is when expensive misunderstandings usually surface.' },
    { title: 'Review', description: 'Each phase closes with a review against what was agreed. Feedback within the agreed revision rounds is folded in before we move on.' },
    { title: 'Hand Over', description: 'Final delivery includes credentials, documentation and a walkthrough with your team, followed by the support window described later in this document.' },
  ],
  phases: [
    {
      name: 'Phase 1: Discovery & Planning',
      activities: ['Requirement gathering session', 'Review of existing systems and assets', 'Scope and sign-off matrix agreed'],
      deliverables: ['Written requirement summary', 'Confirmed scope document', 'Project schedule with named contacts'],
    },
    {
      name: 'Phase 2: Design & Structure',
      activities: ['Structure and layout drafted', 'Design direction agreed', 'Content and asset checklist issued'],
      deliverables: ['Approved structure', 'Approved design direction', 'Asset checklist for your team'],
    },
    {
      name: 'Phase 3: Build & Configuration',
      activities: ['Core build against the approved design', 'Third-party and integration setup', 'Internal quality checks'],
      deliverables: ['Working build on a review environment', 'Configured integrations', 'Internal test report'],
    },
    {
      name: 'Phase 4: Review & Revision',
      activities: ['Client review round', 'Agreed revisions applied', 'Final quality and compatibility pass'],
      deliverables: ['Revision log', 'Signed-off final build'],
    },
    {
      name: 'Phase 5: Launch & Handover',
      activities: ['Go-live', 'Credential and documentation handover', 'Walkthrough session with your team'],
      deliverables: ['Live delivery', 'Handover pack with all credentials', 'Recorded or in-person walkthrough'],
    },
  ],
  team: [
    { role: 'Project Lead', focus: 'Your single point of contact. Owns scope, schedule and every update you receive.' },
    { role: 'Designer', focus: 'Structure, layout and visual direction, working to your brand.' },
    { role: 'Developer', focus: 'Build, integrations and technical quality.' },
    { role: 'Quality Reviewer', focus: 'Cross-device and cross-browser checks before anything reaches you.' },
    { role: 'Support Engineer', focus: 'Post-handover fixes during the support window.' },
  ],
  successMetrics: [
    { metric: 'Milestones delivered on schedule', target: '100% of agreed phases', measuredBy: 'Phase sign-off record' },
    { metric: 'Defects found after handover', target: 'Zero critical', measuredBy: 'Support log during the warranty window' },
    { metric: 'Response time to your messages', target: 'Same working day', measuredBy: 'Shared communication channel' },
    { metric: 'Scope changes handled in writing', target: '100%', measuredBy: 'Written change approvals' },
    { metric: 'Handover completeness', target: 'All credentials and docs', measuredBy: 'Handover checklist signed by you' },
  ],
  deliverables: [
    'Written requirement and scope summary',
    'Approved design direction',
    'Fully built and tested delivery',
    'All source files and code',
    'Every account credential used on the project',
    'Configuration and setup documentation',
    'Walkthrough session with your team',
    'Support during the post-handover window',
  ],
  timeline: [
    { stage: 'Week 1: Discovery & Planning', duration: '1 week', milestones: ['Kickoff call', 'Requirements confirmed in writing', 'Schedule agreed'] },
    { stage: 'Week 2: Design & Structure', duration: '1 week', milestones: ['Structure approved', 'Design direction approved'] },
    { stage: 'Week 3 onward: Build', duration: 'Per package', milestones: ['Build on a review environment', 'Integrations configured', 'Internal testing complete'] },
    { stage: 'Review Window', duration: '3 - 5 days', milestones: ['Client review', 'Agreed revisions applied'] },
    { stage: 'Launch & Handover', duration: '1 - 2 days', milestones: ['Go-live', 'Credentials handed over', 'Walkthrough completed'] },
  ],
  paymentMilestones: [
    { stage: 'On acceptance', percentage: '50%', trigger: 'Signed acceptance sheet received; the delivery slot is reserved and kickoff scheduled' },
    { stage: 'On review build', percentage: '30%', trigger: 'Build available for your review and the revision window opens' },
    { stage: 'On handover', percentage: '20%', trigger: 'Go-live complete and the handover pack delivered' },
  ],
  packagesIntro:
    'Each package below is a fixed price for a fixed scope. Pick the tier that matches what you need now - you can move up mid-engagement and only pay the difference.',
  supportPlan: [
    { title: '30-Day Warranty', description: 'Anything that breaks because of work we delivered is fixed free for thirty days after handover. No argument about whose fault it is.' },
    { title: 'Optional Maintenance Retainer', description: 'Ongoing updates, monitoring and small changes on a rolling monthly retainer, cancellable with 30 days notice.' },
    { title: 'Emergency Response', description: 'If a live delivery goes down, we treat it as urgent regardless of whether you are on a retainer, and tell you immediately what it will take to fix.' },
    { title: 'Documentation That Outlives Us', description: 'The handover pack is written so your own team, or any other vendor, can maintain what we built. You are never locked in.' },
  ],
  faqs: [
    { question: 'What happens if our requirements change midway?', answer: 'Tell us as early as you can. We assess the impact on scope, schedule and cost, send you a written change note, and only start once you approve it. Nothing extra is ever built and billed without that.' },
    { question: 'How many rounds of revisions are included?', answer: 'Two rounds per deliverable, within the agreed scope. Further rounds, or changes that alter the scope, are quoted separately at our standard rate.' },
    { question: 'Who owns the final output?', answer: 'You do, completely - code, designs, content and every account. We hand over all credentials at the end and keep no lock on anything.' },
    { question: 'What do you need from us?', answer: 'A named decision-maker who can approve within a few working days, access to any existing systems or accounts, and your brand assets and content. Delays in these are the single most common cause of a project slipping.' },
    { question: 'What if we go quiet during the project?', answer: 'We will follow up twice. If a project stays inactive on your side for more than 30 days, we pause it and reschedule when you are ready; work already delivered is invoiced per the payment schedule.' },
    { question: 'Do you work with clients outside Madurai?', answer: 'Yes. Most of our work is delivered remotely with calls and a shared communication channel. On-site visits can be arranged and are quoted separately.' },
    { question: 'What happens after handover?', answer: 'You get a thirty day warranty on our work, and the option of a maintenance retainer if you want us to keep looking after it. If you would rather take it in-house, the documentation is written for exactly that.' },
    { question: 'Is this price negotiable?', answer: 'The scope is, and the price follows the scope. If the number is above your budget, tell us the budget and we will show you honestly what fits inside it rather than quietly cutting corners.' },
  ],
  assumptions: [
    'A named person on your side can review and approve within three working days.',
    'Existing accounts, hosting, domains and systems we need access to are made available at kickoff.',
    'Brand assets, content and any product information are supplied in usable form.',
    'Third parties involved on your side respond within the project schedule.',
    'Requirements confirmed in the discovery phase are stable through the build.',
    'Work is delivered remotely unless an on-site visit is quoted separately.',
  ],
  exclusions: [
    'Third-party licences, subscriptions, plugins and premium themes.',
    'Hosting, domain registration and renewal charges.',
    'Advertising spend on any platform.',
    'Content writing, photography and videography, unless stated in the selected package.',
    'Data entry and migration of legacy records, unless stated in the selected package.',
    'Ongoing maintenance after the warranty window, which is a separate retainer.',
    'Any requirement not written into the scope section of this document.',
  ],
  termsAndConditions: [
    { title: 'Payment Terms', description: 'Invoices follow the payment schedule in this document and are due within 7 days of issue. Work pauses on overdue invoices after written notice.' },
    { title: 'Scope Changes', description: 'Anything outside the agreed scope is quoted in writing and only started once you approve it.' },
    { title: 'Revisions', description: 'Two revision rounds per deliverable are included. Further rounds are quoted separately.' },
    { title: 'Client Responsibilities', description: 'Timely approvals, access and content are required to hold the schedule. Delays on your side move the delivery date by the same amount.' },
    { title: 'Ownership', description: 'On final payment, all deliverables, source files and account credentials transfer to you in full.' },
    { title: 'Confidentiality', description: 'Anything you share with us stays confidential, and we will sign your NDA if you have one.' },
    { title: 'Warranty', description: 'Defects in delivered work are fixed free for 30 days after handover. This does not cover changes in requirements or third-party service failures.' },
    { title: 'Validity', description: 'This proposal and its pricing remain valid for 30 days from the date of issue.' },
  ],
  acceptanceNote:
    'By signing below, the client confirms acceptance of the scope, timeline, pricing, assumptions and exclusions set out in this proposal. Work begins once the signed acceptance sheet and the first invoice payment are received. The quoted pricing holds only until the validity date shown on the cover.',
  validityDays: 30,
});

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected\n');

    for (const [key, cfg] of Object.entries(CONTENT)) {
      // Match on any of the aliases so it finds "SEO", "Local SEO", etc.
      const regex = new RegExp(cfg.match.join('|'), 'i');
      const service = await Service.findOne({ name: regex, status: { $ne: 2 } });

      if (!service) {
        console.log(`⚠️  ${key}: no matching service found (looked for ${cfg.match.join(' / ')}) - skipped`);
        continue;
      }

      service.proposal = cfg.proposal;

      // Replace the packages with the ones quoted in the reference document
      service.packages = cfg.packages.map((p) => ({
        name: p.name,
        targetReach: p.targetReach,
        price: p.price,
        billingCycle: p.billingCycle,
        features: p.features,
        isPopular: Boolean(p.isPopular),
        status: 0,
      }));

      await service.save();
      console.log(`📄 ${key}: proposal content + ${cfg.packages.length} packages written to "${service.name}"`);
    }

    /*
      Every other service gets the shared company-level content so it renders a
      complete document instead of a pricing sheet. Services that already carry
      their own executive summary are left alone.
    */
    const all = await Service.find({ status: { $ne: 2 } });
    let filled = 0;

    for (const service of all) {
      const existing = service.proposal || {};
      if ((existing.executiveSummary || []).length > 0) continue;

      service.proposal = sharedProposal(service.name);
      await service.save();
      filled += 1;
      console.log(`📋 ${service.name}: shared proposal content applied`);
    }

    if (filled > 0) {
      console.log(
        `\n   ${filled} service(s) received the shared template. Edit the service-specific`
      );
      console.log('   sections (scope, timeline, deliverables, metrics) before sending those out.');
    }

    console.log('\n🎉 Proposal content seeded.');
    console.log('   Preview it under Service Management → ⋮ → Preview Proposal.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error.message);
    process.exit(1);
  }
};

seed();
