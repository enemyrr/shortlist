/**
 * A realistic ~200-tool corpus for benchmarking shortlist's keyword vs. embedding
 * selection. Tools are lightweight descriptors — shortlist's index only reads each
 * tool's `description` and parameter names, so we don't need full zod schemas.
 *
 * 30 "target" tools each carry two labeled queries:
 *   - lexical:  reuses the tool's own words (keyword search should ace these)
 *   - semantic: a paraphrase with DIFFERENT words, same intent (where embeddings help)
 *
 * The rest are distractors — realistic CRUD/API tools, several of them deliberately
 * sharing words with the *semantic* queries to mislead pure keyword matching.
 */

export type ToolDescriptor = { description: string; params: string[] };
export type ToolSetLite = Record<string, ToolDescriptor>;

export type Target = {
  name: string;
  description: string;
  params: string[];
  lexical: string;
  semantic: string;
  alternatives?: string[];
};

export const targets: Target[] = [
  { name: "deployToVercel", description: "Deploy the current build to Vercel production hosting.", params: ["projectId", "branch"],
    lexical: "deploy the build to vercel", semantic: "ship it to prod" },
  { name: "createStripeRefund", description: "Issue a refund for a Stripe charge or payment intent.", params: ["chargeId", "amount"],
    lexical: "refund a stripe charge", semantic: "give the customer their money back" },
  { name: "createJiraTicket", description: "Open a new Jira issue in a project backlog.", params: ["project", "summary", "priority"],
    lexical: "create a jira ticket", semantic: "log a defect for the team to triage" },
  { name: "sendSlackMessage", description: "Post a message to a Slack channel or direct conversation.", params: ["channel", "text"],
    lexical: "send a slack message", semantic: "ping the team in chat" },
  { name: "queryPostgres", description: "Run a read-only SQL query against the Postgres database.", params: ["sql"],
    lexical: "run a sql query on postgres", semantic: "pull some rows out of the relational store" },
  { name: "uploadToS3", description: "Upload a file or object to an Amazon S3 bucket.", params: ["bucket", "key", "body"],
    lexical: "upload a file to s3", semantic: "stash this blob in cloud object storage" },
  { name: "resizeImage", description: "Resize or scale an image to the given dimensions.", params: ["url", "width", "height"],
    lexical: "resize an image", semantic: "make this photo smaller" },
  { name: "transcribeAudio", description: "Convert spoken audio into text using speech recognition.", params: ["audioUrl"],
    lexical: "transcribe audio to text", semantic: "turn this voice recording into a written transcript" },
  { name: "translateText", description: "Translate text from one language into another.", params: ["text", "targetLang"],
    lexical: "translate this text", semantic: "say this sentence in french" },
  { name: "geocodeAddress", description: "Convert a street address into latitude and longitude coordinates.", params: ["address"],
    lexical: "geocode an address", semantic: "what are the map coordinates of fifth avenue" },
  { name: "getWeatherForecast", description: "Get the weather forecast for a location over the coming days.", params: ["city", "days"],
    lexical: "weather forecast for london", semantic: "is it going to rain tomorrow in london" },
  { name: "bookFlight", description: "Search and book an airline flight between two airports.", params: ["from", "to", "date"],
    lexical: "book a flight to tokyo", semantic: "i need to get to tokyo by air next week" },
  { name: "createCalendarEvent", description: "Add an event to the user's calendar with a start and end time.", params: ["title", "start", "end"],
    lexical: "create a calendar event", semantic: "block out three o'clock for a sync" },
  { name: "sendEmail", description: "Compose and send an email message to recipients.", params: ["to", "subject", "body"],
    lexical: "send an email", semantic: "drop my manager a quick note over inbox" },
  { name: "summarizeDocument", description: "Generate a concise summary of a long document.", params: ["text"],
    lexical: "summarize this document", semantic: "give me the gist of this lengthy report" },
  { name: "convertCurrency", description: "Convert an amount from one currency to another at current exchange rates.", params: ["amount", "from", "to"],
    lexical: "convert currency from usd to eur", semantic: "how many euros is a hundred dollars" },
  { name: "createGithubPullRequest", description: "Open a pull request on a GitHub repository.", params: ["repo", "head", "base"],
    lexical: "open a github pull request", semantic: "i want my branch merged into main for review" },
  { name: "runShellCommand", description: "Execute a shell command in a sandboxed terminal.", params: ["command"],
    lexical: "run a shell command", semantic: "list the files from the command line" },
  { name: "generateImage", description: "Generate an image from a text prompt using a diffusion model.", params: ["prompt"],
    lexical: "generate an image from a prompt", semantic: "draw me a picture of a sunset over mountains" },
  { name: "chargeCreditCard", description: "Charge a customer's credit card for a purchase.", params: ["token", "amount"],
    lexical: "charge a credit card", semantic: "take payment from the buyer" },
  { name: "cancelSubscription", description: "Cancel an active recurring subscription.", params: ["subscriptionId"],
    lexical: "cancel a subscription", semantic: "stop charging me every month" },
  { name: "trackShipment", description: "Get the delivery status of a package by its tracking number.", params: ["trackingNumber"],
    lexical: "track a shipment", semantic: "where is my parcel right now" },
  { name: "searchProducts", description: "Search the product catalog by keyword and filters.", params: ["query", "category"],
    lexical: "search products in the catalog", semantic: "help me find a pair of trail running sneakers" },
  { name: "addToCart", description: "Add a product to the shopping cart.", params: ["productId", "quantity"],
    lexical: "add this product to the cart", semantic: "i'll take two of these please" },
  { name: "createInvoice", description: "Create and issue an invoice to a customer.", params: ["customer", "lineItems"],
    lexical: "create an invoice", semantic: "bill the client for last month's work" },
  { name: "resetPassword", description: "Send a password reset link to a user's email address.", params: ["email"],
    lexical: "reset my password", semantic: "i'm locked out of my account and can't sign in" },
  { name: "provisionServer", description: "Spin up a new cloud virtual machine instance.", params: ["region", "size"],
    lexical: "provision a new server", semantic: "i need another box running in us-east" },
  { name: "scaleKubernetes", description: "Scale a Kubernetes deployment to a number of replicas.", params: ["deployment", "replicas"],
    lexical: "scale the kubernetes deployment", semantic: "add more pods to handle the extra traffic" },
  { name: "queryAnalytics", description: "Query website analytics for pageviews and sessions.", params: ["metric", "dateRange"],
    lexical: "query analytics for pageviews", semantic: "how many visitors hit the site yesterday" },
  { name: "moderateContent", description: "Check user-generated text for policy violations and toxicity.", params: ["text"],
    lexical: "moderate this content", semantic: "is this comment offensive or abusive" },
];

/**
 * Distractors — realistic tools that add noise. Several intentionally share words
 * with the SEMANTIC queries above (e.g. a shipping tool vs. "ship it to prod") so
 * keyword search has plausible-but-wrong matches to fall for.
 */
export const distractors: ToolDescriptor & { name: string }[] | { name: string; description: string; params: string[] }[] = [
  // deliberate keyword traps for the semantic queries
  { name: "createShippingLabel", description: "Create a shipping label to ship a package to a customer.", params: ["address", "weight"] },
  { name: "gitStash", description: "Stash uncommitted git changes to revisit later.", params: ["message"] },
  { name: "gitPull", description: "Pull the latest changes from a git remote branch.", params: ["remote", "branch"] },
  { name: "pinMessage", description: "Pin a message to the top of a channel.", params: ["channel", "messageId"] },
  { name: "pingHost", description: "Ping a host to check network reachability and latency.", params: ["host"] },
  { name: "countWords", description: "Count the number of words in a block of text.", params: ["text"] },
  { name: "getServerLogs", description: "Fetch recent application log entries from a server.", params: ["service", "lines"] },
  { name: "createTeam", description: "Create a new team and invite members.", params: ["name", "members"] },
  { name: "getAccountBalance", description: "Get the current money balance for a customer account.", params: ["accountId"] },
  { name: "uploadPhoto", description: "Upload a photo to a shared album.", params: ["albumId", "file"] },
  { name: "startVoiceCall", description: "Start a voice call with another user.", params: ["userId"] },
  { name: "getMapTiles", description: "Fetch map tiles for rendering an interactive map.", params: ["z", "x", "y"] },
  { name: "createNote", description: "Create a sticky note in the notes app.", params: ["title", "body"] },
  { name: "drawShape", description: "Draw a vector shape onto the canvas.", params: ["kind", "coords"] },
  { name: "listFiles", description: "List files in a directory on disk.", params: ["path"] },
  { name: "mergeBranch", description: "Merge one git branch into another locally.", params: ["source", "target"] },
  { name: "getTrafficReport", description: "Get the current road traffic report for a route.", params: ["route"] },
  { name: "rainCheckEvent", description: "Reschedule an event due to a rain check.", params: ["eventId"] },

  // Stripe-ish
  { name: "createCustomer", description: "Create a new customer record.", params: ["email", "name"] },
  { name: "createPaymentIntent", description: "Create a Stripe payment intent for a future charge.", params: ["amount", "currency"] },
  { name: "createCoupon", description: "Create a discount coupon.", params: ["percentOff", "duration"] },
  { name: "createPrice", description: "Create a price for a product.", params: ["product", "unitAmount"] },
  { name: "createProduct", description: "Create a product in the catalog.", params: ["name", "description"] },
  { name: "listCharges", description: "List recent charges on the account.", params: ["limit"] },
  { name: "createPayout", description: "Pay out the available balance to a bank account.", params: ["amount"] },
  { name: "retrieveBalance", description: "Retrieve the platform balance.", params: [] },
  { name: "createDispute", description: "Open a dispute on a charge.", params: ["chargeId", "reason"] },
  { name: "finalizeInvoice", description: "Finalize a draft invoice so it can be paid.", params: ["invoiceId"] },

  // GitHub-ish
  { name: "createGithubIssue", description: "Open a new issue on a GitHub repository.", params: ["repo", "title"] },
  { name: "mergePullRequest", description: "Merge an open pull request into its base branch.", params: ["repo", "number"] },
  { name: "createRelease", description: "Publish a new release with release notes.", params: ["repo", "tag"] },
  { name: "addLabel", description: "Add a label to an issue or pull request.", params: ["repo", "number", "label"] },
  { name: "listCommits", description: "List recent commits on a branch.", params: ["repo", "branch"] },
  { name: "createBranch", description: "Create a new branch from a base ref.", params: ["repo", "name"] },
  { name: "forkRepo", description: "Fork a repository into your account.", params: ["repo"] },
  { name: "starRepo", description: "Star a repository.", params: ["repo"] },
  { name: "reviewPullRequest", description: "Submit a review on a pull request.", params: ["repo", "number", "verdict"] },
  { name: "dispatchWorkflow", description: "Trigger a GitHub Actions workflow run.", params: ["repo", "workflow"] },

  // Slack-ish
  { name: "createChannel", description: "Create a new Slack channel.", params: ["name", "isPrivate"] },
  { name: "archiveChannel", description: "Archive a Slack channel.", params: ["channel"] },
  { name: "inviteToChannel", description: "Invite a user to a channel.", params: ["channel", "userId"] },
  { name: "setStatus", description: "Set your Slack status and emoji.", params: ["text", "emoji"] },
  { name: "uploadFileToSlack", description: "Upload a file and share it in a channel.", params: ["channel", "file"] },
  { name: "addReaction", description: "Add an emoji reaction to a message.", params: ["channel", "ts", "emoji"] },
  { name: "scheduleMessage", description: "Schedule a Slack message for later.", params: ["channel", "text", "postAt"] },

  // AWS-ish
  { name: "createS3Bucket", description: "Create a new Amazon S3 bucket.", params: ["name", "region"] },
  { name: "listS3Objects", description: "List objects in an S3 bucket.", params: ["bucket", "prefix"] },
  { name: "deleteS3Object", description: "Delete an object from an S3 bucket.", params: ["bucket", "key"] },
  { name: "invokeLambda", description: "Invoke an AWS Lambda function.", params: ["functionName", "payload"] },
  { name: "startEc2Instance", description: "Start a stopped EC2 instance.", params: ["instanceId"] },
  { name: "stopEc2Instance", description: "Stop a running EC2 instance.", params: ["instanceId"] },
  { name: "putDynamoItem", description: "Write an item to a DynamoDB table.", params: ["table", "item"] },
  { name: "publishSns", description: "Publish a message to an SNS topic.", params: ["topic", "message"] },
  { name: "sendSqsMessage", description: "Send a message to an SQS queue.", params: ["queueUrl", "body"] },
  { name: "createCloudwatchAlarm", description: "Create a CloudWatch metric alarm.", params: ["metric", "threshold"] },

  // Google-ish
  { name: "createGoogleDoc", description: "Create a new Google Docs document.", params: ["title"] },
  { name: "appendSheetRow", description: "Append a row to a Google Sheet.", params: ["spreadsheetId", "values"] },
  { name: "shareDriveFile", description: "Share a Google Drive file with someone.", params: ["fileId", "email"] },
  { name: "searchDrive", description: "Search files in Google Drive.", params: ["query"] },
  { name: "createGoogleMeet", description: "Create a Google Meet video meeting link.", params: ["title", "time"] },
  { name: "listGmailThreads", description: "List Gmail threads matching a search.", params: ["query"] },
  { name: "labelGmailMessage", description: "Apply a label to a Gmail message.", params: ["messageId", "label"] },
  { name: "createGmailDraft", description: "Create a draft email in Gmail.", params: ["to", "body"] },

  // Jira / Notion / Linear-ish
  { name: "transitionIssue", description: "Move a Jira issue to a new status.", params: ["issueId", "status"] },
  { name: "assignIssue", description: "Assign a Jira issue to a user.", params: ["issueId", "assignee"] },
  { name: "addComment", description: "Add a comment to an issue.", params: ["issueId", "body"] },
  { name: "createSprint", description: "Create a new sprint in a board.", params: ["board", "name"] },
  { name: "createNotionPage", description: "Create a page in a Notion database.", params: ["database", "properties"] },
  { name: "queryNotionDatabase", description: "Query a Notion database with filters.", params: ["database", "filter"] },
  { name: "createLinearIssue", description: "Create an issue in Linear.", params: ["team", "title"] },

  // Twilio / comms
  { name: "sendSms", description: "Send an SMS text message to a phone number.", params: ["to", "body"] },
  { name: "makePhoneCall", description: "Place an outbound phone call.", params: ["to", "twiml"] },
  { name: "sendWhatsapp", description: "Send a WhatsApp message.", params: ["to", "body"] },
  { name: "verifyOtp", description: "Verify a one-time passcode sent to a user.", params: ["phone", "code"] },

  // Calendar / scheduling
  { name: "listCalendarEvents", description: "List upcoming events on a calendar.", params: ["calendarId", "range"] },
  { name: "deleteCalendarEvent", description: "Delete an event from a calendar.", params: ["eventId"] },
  { name: "findFreeSlot", description: "Find a free time slot across attendees.", params: ["attendees", "duration"] },
  { name: "setReminder", description: "Set a reminder notification for a time.", params: ["text", "time"] },

  // E-commerce / shop
  { name: "removeFromCart", description: "Remove a product from the shopping cart.", params: ["productId"] },
  { name: "checkout", description: "Complete checkout and place the order.", params: ["cartId"] },
  { name: "applyDiscountCode", description: "Apply a discount code to the cart.", params: ["code"] },
  { name: "getOrderStatus", description: "Get the status of a placed order.", params: ["orderId"] },
  { name: "requestReturn", description: "Start a return for an order item.", params: ["orderId", "itemId"] },
  { name: "listInventory", description: "List inventory levels for products.", params: ["warehouseId"] },
  { name: "restockProduct", description: "Add stock for a product in a warehouse.", params: ["productId", "quantity"] },

  // Media / AI
  { name: "textToSpeech", description: "Synthesize spoken audio from text.", params: ["text", "voice"] },
  { name: "removeBackground", description: "Remove the background from an image.", params: ["url"] },
  { name: "ocrImage", description: "Extract text from an image using OCR.", params: ["url"] },
  { name: "classifyImage", description: "Classify the contents of an image.", params: ["url"] },
  { name: "embedText", description: "Compute a vector embedding for a piece of text.", params: ["text"] },
  { name: "detectLanguage", description: "Detect which language a text is written in.", params: ["text"] },
  { name: "extractEntities", description: "Extract named entities from text.", params: ["text"] },
  { name: "sentimentAnalysis", description: "Score the sentiment of a piece of text.", params: ["text"] },

  // Infra / devops
  { name: "rollbackDeployment", description: "Roll back a deployment to a previous version.", params: ["service", "version"] },
  { name: "tailLogs", description: "Stream live logs from a running service.", params: ["service"] },
  { name: "restartService", description: "Restart a running service.", params: ["service"] },
  { name: "createDnsRecord", description: "Create a DNS record for a domain.", params: ["domain", "type", "value"] },
  { name: "renewCertificate", description: "Renew a TLS certificate for a domain.", params: ["domain"] },
  { name: "runMigration", description: "Run pending database migrations.", params: ["target"] },
  { name: "createDatabaseBackup", description: "Take a backup snapshot of the database.", params: ["database"] },
  { name: "restoreBackup", description: "Restore the database from a backup snapshot.", params: ["snapshotId"] },
  { name: "rotateApiKey", description: "Rotate an API key for a service.", params: ["service"] },
  { name: "grantIamRole", description: "Grant an IAM role to a principal.", params: ["principal", "role"] },

  // Finance / data
  { name: "getStockQuote", description: "Get the latest stock price quote for a ticker.", params: ["ticker"] },
  { name: "calculateTax", description: "Calculate sales tax for an amount and region.", params: ["amount", "region"] },
  { name: "exportCsv", description: "Export a dataset to a CSV file.", params: ["dataset"] },
  { name: "importCsv", description: "Import rows from a CSV file.", params: ["file", "table"] },
  { name: "scheduleReport", description: "Schedule a recurring report to be emailed.", params: ["report", "cron"] },
  { name: "forecastRevenue", description: "Forecast revenue from historical data.", params: ["months"] },

  // Misc realistic
  { name: "shortenUrl", description: "Create a short link for a long URL.", params: ["url"] },
  { name: "generateQrCode", description: "Generate a QR code image for data.", params: ["data"] },
  { name: "scrapeWebpage", description: "Fetch and extract content from a web page.", params: ["url"] },
  { name: "screenshotPage", description: "Take a screenshot of a web page.", params: ["url"] },
  { name: "validateEmail", description: "Check whether an email address is valid and deliverable.", params: ["email"] },
  { name: "lookupDomain", description: "Look up WHOIS information for a domain.", params: ["domain"] },
  { name: "compressFile", description: "Compress a file into a zip archive.", params: ["path"] },
  { name: "encryptFile", description: "Encrypt a file with a passphrase.", params: ["path", "passphrase"] },
  { name: "signDocument", description: "Apply an electronic signature to a document.", params: ["documentId", "signer"] },
  { name: "mergePdf", description: "Merge multiple PDF files into one.", params: ["files"] },
  { name: "splitPdf", description: "Split a PDF into separate pages.", params: ["file"] },
  { name: "fillPdfForm", description: "Fill out fields in a PDF form.", params: ["file", "fields"] },
] as { name: string; description: string; params: string[] }[];

// Programmatic filler to push the corpus to ~200 tools — generic CRUD across made-up
// microservices. Pure noise, which is realistic: most tool sets are mostly CRUD.
const fillerServices = ["billing", "crm", "hr", "support", "fleet", "iot", "loyalty", "ads"];
const fillerVerbs = ["create", "update", "delete", "list", "get", "archive"];
const fillerNouns = ["record", "policy", "ticket", "device", "campaign", "segment", "rule", "tag"];

export const filler: { name: string; description: string; params: string[] }[] = [];
for (const svc of fillerServices) {
  for (const noun of fillerNouns) {
    const verb = fillerVerbs[(svc.length + noun.length) % fillerVerbs.length];
    const name = `${svc}_${verb}${noun.charAt(0).toUpperCase()}${noun.slice(1)}`;
    filler.push({
      name,
      description: `${verb.charAt(0).toUpperCase()}${verb.slice(1)} a ${noun} in the ${svc} service.`,
      params: ["id"],
    });
  }
}

export type Category =
  | "lexical"
  | "paraphrase"
  | "acronym"
  | "typo"
  | "exact-name"
  | "verbose"
  | "multilingual";

export type Case = { query: string; expected: string; category: Category; alternatives?: string[] };

/** Human-readable description of what each category stresses — used in the results doc. */
export const categoryMeta: Record<Category, string> = {
  lexical: "Query reuses the tool's own words. Keyword should ace these.",
  paraphrase: "Same intent, different words (synonyms, intent-only). Where embeddings help.",
  acronym: "Abbreviation/jargon absent from the tool's name and description (k8s, PR, FX, CI).",
  typo: "Misspelled queries — exact-token matching degrades, embeddings are more robust.",
  "exact-name": "Rare product nouns present verbatim (DynamoDB, Lambda, SNS). Keyword anchors; embeddings can smear across similar tools.",
  verbose: "Long, noisy natural-language requests with the real intent buried in context.",
  multilingual: "Non-English requests (Swedish, French, Spanish, German). Keyword has no shared tokens at all.",
};

/**
 * Extra labeled queries beyond the lexical/paraphrase pair each target carries.
 * Every `expected` must name a tool that exists in the corpus (validated in buildCorpus).
 */
export const extraCases: Case[] = [
  // ── acronym / jargon (abbreviation NOT in the tool name or description) ──
  { category: "acronym", query: "scale k8s up", expected: "scaleKubernetes" },
  { category: "acronym", query: "open a PR for my branch", expected: "createGithubPullRequest" },
  { category: "acronym", query: "spin up a VM", expected: "provisionServer" },
  { category: "acronym", query: "get the FX rate", expected: "convertCurrency" },
  { category: "acronym", query: "kick off a CI run", expected: "dispatchWorkflow" },
  { category: "acronym", query: "query the db for users", expected: "queryPostgres" },

  // ── typo / misspelling ──
  { category: "typo", query: "deploey the buld to vercel", expected: "deployToVercel" },
  { category: "typo", query: "refnud a strpie charge", expected: "createStripeRefund" },
  { category: "typo", query: "creat a jira tickett", expected: "createJiraTicket" },
  { category: "typo", query: "snd a slack mesage", expected: "sendSlackMessage" },
  { category: "typo", query: "translte this txt", expected: "translateText" },
  { category: "typo", query: "geocode an adress", expected: "geocodeAddress" },
  { category: "typo", query: "summrize this documnt", expected: "summarizeDocument" },
  { category: "typo", query: "resize an iamge", expected: "resizeImage" },
  { category: "typo", query: "cancle a subscription", expected: "cancelSubscription" },
  { category: "typo", query: "uplaod a file to s3", expected: "uploadToS3" },

  // ── exact-name / product noun present verbatim (keyword should anchor it) ──
  { category: "exact-name", query: "write an item to DynamoDB", expected: "putDynamoItem" },
  { category: "exact-name", query: "invoke a Lambda function", expected: "invokeLambda" },
  { category: "exact-name", query: "publish to an SNS topic", expected: "publishSns" },
  { category: "exact-name", query: "send a message to an SQS queue", expected: "sendSqsMessage" },
  { category: "exact-name", query: "create a CloudWatch alarm on cpu", expected: "createCloudwatchAlarm" },
  { category: "exact-name", query: "run OCR on this scan", expected: "ocrImage" },
  { category: "exact-name", query: "generate a QR code for this link", expected: "generateQrCode" },

  // ── verbose / noisy natural language (intent buried in context) ──
  { category: "verbose", query: "Hey, when you get a sec, could you put together a short overview of this really long report I was sent? I don't have time to read the whole thing.", expected: "summarizeDocument" },
  { category: "verbose", query: "The customer emailed really upset — they want the money from last week's charge returned, can you sort out the refund for them.", expected: "createStripeRefund" },
  { category: "verbose", query: "Our production traffic is spiking and the pods are completely maxed out, we need to handle a lot more load right now.", expected: "scaleKubernetes" },
  { category: "verbose", query: "I keep getting told my login is wrong and now I'm completely locked out of my account, can you help me get back in.", expected: "resetPassword" },
  { category: "verbose", query: "Can you let everyone in the channel know that the deploy just finished successfully.", expected: "sendSlackMessage" },
  { category: "verbose", query: "I'd really like to know whether I should pack an umbrella for when I land in London tomorrow afternoon.", expected: "getWeatherForecast" },
  { category: "verbose", query: "We just wrapped up the whole project for Acme Corp, it's time to send them the bill for the work.", expected: "createInvoice" },
  { category: "verbose", query: "Could you put my new feature branch up so the rest of the team can look it over before we merge it into main.", expected: "createGithubPullRequest" },

  // ── multilingual (sv = Swedish, fr, es, de) ──
  { category: "multilingual", query: "skicka ett mejl till chefen", expected: "sendEmail" }, // sv
  { category: "multilingual", query: "boka en flygresa till tokyo", expected: "bookFlight" }, // sv
  { category: "multilingual", query: "vad är vädret i london imorgon", expected: "getWeatherForecast" }, // sv
  { category: "multilingual", query: "översätt den här texten", expected: "translateText" }, // sv
  { category: "multilingual", query: "avbryt min prenumeration", expected: "cancelSubscription" }, // sv
  { category: "multilingual", query: "traduire ce texte en anglais", expected: "translateText" }, // fr
  { category: "multilingual", query: "envía un mensaje al canal de slack", expected: "sendSlackMessage" }, // es
  { category: "multilingual", query: "erstelle ein jira-ticket", expected: "createJiraTicket" }, // de
];

/** Stable display order for categories in tables/reports. */
export const categoryOrder: Category[] = [
  "lexical", "paraphrase", "acronym", "typo", "exact-name", "verbose", "multilingual",
];

export function buildCorpus(): { tools: ToolSetLite; cases: Case[] } {
  const tools: ToolSetLite = {};
  const add = (name: string, description: string, params: string[]) => {
    // inputSchema.properties is what shortlist reads for param names (no zod needed).
    (tools as any)[name] = {
      description,
      inputSchema: { properties: Object.fromEntries(params.map((p) => [p, {}])) },
    };
  };

  for (const t of targets) add(t.name, t.description, t.params);
  for (const d of distractors as any[]) add(d.name, d.description, d.params);
  for (const f of filler) add(f.name, f.description, f.params);

  const cases: Case[] = [];
  for (const t of targets) {
    cases.push({ query: t.lexical, expected: t.name, category: "lexical", alternatives: t.alternatives });
    cases.push({ query: t.semantic, expected: t.name, category: "paraphrase", alternatives: t.alternatives });
  }
  cases.push(...extraCases);

  // Guard: a typo in any `expected` would silently make a query unwinnable. Fail loud instead.
  for (const c of cases) {
    if (!(c.expected in tools)) {
      throw new Error(`bench corpus: case "${c.query}" expects unknown tool "${c.expected}"`);
    }
    for (const alt of c.alternatives ?? []) {
      if (!(alt in tools)) throw new Error(`bench corpus: alternative "${alt}" is not a known tool`);
    }
  }

  return { tools, cases };
}
