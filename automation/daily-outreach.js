#!/usr/bin/env node

/**
 * Automated Daily BOL Seller Outreach
 * Sends up to 20 SEO partnership messages per day (Boostchamp.org) to unique sellers
 */

const https = require('https');

// Configuration
const API_URL = 'https://bol-seller-messenger.vercel.app';
const LOG_FILE = '/tmp/bol-daily-outreach.log';
const REQUEST_TIMEOUT = 310000; // 5m10s - must exceed serverless 5-min limit so we get the response

// Browser profiles to rotate (4 msgs per run, 2 passes/day max each; daily cap applies overall).
// First three are bol-specific accounts; verified trio follows;
// remaining Dutch-locale accounts are candidates - their first use proves bol.com access,
// failures are logged and the run moves on. Trim this list if accounts misbehave.
const PROFILES = [
  'k1amufoa', // own company account (Boostchamp)
  'j5yil3n',  // hallo@rankenopbol.com
  'k1fgmwtq', // delia.roijen (verified)
  'j5xabn7',  // driesje.kwinten (verified)
  'jhbvfyc',  // john.bakker77 (verified)
  'j6uqomm',  // reinhard.lenters
  'j6vlavm',  // joaquim.swaan
  'j7b7kbp',  // sije.turgut
  'j7n51wh',  // Anneke.Amalia
  'j6so275',  // killian.brink
  'kvbm05i',  // elkenotaris2018
  'k1ax3n9w', // jordanwijdenes
  'k1bmr4r3', // jansenjeanie
  'k1bmruil', // arthurwinselburg
  'k1c7eyvk', // jdebruin007
  'k1ai20ih', // ndssbeheer
  'j5xabn6',  // arthurabias168
  'j5xars6',  // maartje.mrveiling
  'j65gaac',  // contact@mrkortingscode.nl
  'j7cb39g',  // Akaash@mrkortingscode.nl
];

// Target keywords: 8 niches with whitelabel products, high margins, medium-low competition.
// 120 keywords = 120+ days of one-keyword-per-day rotation.
const TARGET_KEYWORDS = [
  // Beauty / skincare
  'gezichtscreme', 'gezichtsserum', 'oogcreme', 'nachtcreme', 'dagcreme',
  'micellair water', 'gezichtsreinigingsborstel', 'led gezichtsmasker', 'dermaroller', 'gezichtssauna',
  'haarserum', 'haarmasker', 'wimperserum', 'wenkbrauwserum', 'nagelriemolie',
  // Kitchen gadgets
  'keukenweegschaal', 'groentesnijder', 'knoflookpers', 'citroenpers', 'handmixer',
  'staafmixer', 'keukenthermometer', 'vleesthermometer', 'koelkastthermometer', 'luchtdichte bewaardoos',
  'keukenorganizer', 'kruidenrek', 'afdruiprek', 'broodtrommel', 'eierkoker',
  // Pet accessories
  'hondenbed', 'kattenbed', 'hondenmand', 'kattenkrabpaal', 'kattenluik',
  'hondentuig', 'halsband hond', 'kattenbak', 'kattenbakmat', 'voerbak hond',
  'drinkfontein kat', 'hondenspeelgoed', 'kattenspeelgoed', 'hondenjas', 'kattenborstel',
  // Home organization
  'opbergbox', 'opbergmand', 'kledinghanger', 'broekhanger', 'schoenenrek',
  'schoenenorganizer', 'ladeorganizer', 'badkamerorganizer', 'make-up organizer', 'sieradendoos',
  'juwelendoos', 'kabelorganizer', 'sleutelhanger', 'kapstok', 'wasmand',
  // Fitness accessories
  'weerstandsband', 'fitnessband', 'yogamat', 'yoga blokken', 'pilates ring',
  'buikspiertrainer', 'springtouw', 'halterset', 'kettlebell', 'foam roller',
  'massagebal', 'fitness handschoenen', 'sporttas', 'waterfles sport', 'sport oordopjes',
  // Phone / tablet accessories
  'telefoonhoesje', 'telefoonhouder auto', 'telefoonhouder fiets', 'telefoonstandaard', 'magsafe houder',
  'magsafe powerbank', 'powerbank', 'usb c kabel', 'lightning kabel', 'screenprotector',
  'tablet hoesje', 'tablet houder', 'selfie stick', 'ring light', 'bluetooth adapter',
  // Baby products
  'bijtring', 'babyspeelgoed', 'babydeken', 'slaapzak baby', 'babybadje',
  'luiertas', 'babyfoon', 'autostoel baby', 'kinderstoel', 'babybox',
  'buggy', 'wandelwagen', 'draagdoek baby', 'babykleding', 'babyschoentjes',
  // Car accessories
  'auto organizer', 'kofferbak organizer', 'autostoel beschermer', 'autohoes', 'stuurhoes',
  'dashboard mat', 'autoluchtverfrisser', 'auto stofzuiger', 'autopoetsdoek', 'microvezeldoek auto',
  'ruitenwisser', 'auto opberger', 'zonnescherm auto', 'autokit', 'autostoelhoezen',
];

// Fixed subject + 10 rotating SEO templates for Boostchamp.org.
// Supported placeholders: {{sellerName}}, {{productTitle}}, {{keyword}}, {{senderName}}, {{senderEmail}}.
const SUBJECT = 'Hoger ranken op Bol.com? SEO';

const MESSAGE_TEMPLATES = [
  `Hallo {{sellerName}},

Ik zag dat {{productTitle}} van uw winkel op Bol.com wordt aangeboden. Met gerichte SEO-optimalisatie kan dit product hoger gaan ranken en meer organische bezoekers trekken.

Boostchamp.org helpt bol.com-verkopers hierbij en geeft u 25% korting op uw eerste SEO-order. Daarnaast promoten we deze producten nu ook via ons influencernetwerk voor extra zichtbaarheid.

Staat u open voor een korte kennismaking?

Met vriendelijke groet,
{{senderName}}
Boostchamp.org
{{senderEmail}}

Geen interesse? Laat het gerust weten, dan nemen we geen contact meer op.`,

  `Hallo {{sellerName}},

In de zoekresultaten op Bol.com speelt concurrentie een grote rol. Voor {{productTitle}} liggen er nog kansen om hoger te ranken dan vergelijkbare producten.

We bespreken graag wat Boostchamp.org voor uw winkel kan betekenen. Als welkomstactie krijgt u 25% korting op uw eerste SEO-order. We promoten deze producten nu ook via ons influencernetwerk.

Zullen we een vrijblijvend gesprek plannen?

Met vriendelijke groet,
{{senderName}}
Boostchamp.org
{{senderEmail}}

Geen interesse? Laat het gerust weten, dan nemen we geen contact meer op.`,

  `Hallo {{sellerName}},

We helpen bol.com-verkopers aan hogere rankings in de zoekresultaten. Opvallend: {{productTitle}} van uw winkel heeft hier nog niet de volledige zichtbaarheid.

Voor nieuwe klanten bieden we 25% korting op uw eerste SEO-order. Daarnaast promoten we deze producten nu ook via ons influencernetwerk, wat uw bereik extra kan vergroten.

Interesse om de mogelijkheden te bespreken?

Met vriendelijke groet,
{{senderName}}
Boostchamp.org
{{senderEmail}}

Geen interesse? Laat het gerust weten, dan nemen we geen contact meer op.`,

  `Hallo {{sellerName}},

Sommige producten verdienen meer aandacht dan ze nu krijgen. Met frisse SEO voor {{productTitle}} kan uw winkel beter vindbaar worden op Bol.com.

Boostchamp.org focust op producten waar nog ruimte ligt voor groei. U ontvangt 25% korting op uw eerste SEO-order en we promoten deze producten nu ook via ons influencernetwerk.

Zullen we kort bekijken hoe u beter kunt ranken?

Met vriendelijke groet,
{{senderName}}
Boostchamp.org
{{senderEmail}}

Geen interesse? Laat het gerust weten, dan nemen we geen contact meer op.`,

  `Hallo {{sellerName}},

Bij veel verkopers in dit segment liggen de marges goed, maar blijven producten zoals {{productTitle}} onderbelicht in de zoekresultaten. Met professionele SEO haalt u meer uit uw bestaande assortiment.

Boostchamp.org biedt u 25% korting op uw eerste SEO-order en we promoten deze producten nu ook via ons influencernetwerk.

Zullen we bespreken wat wij voor uw winkel kunnen doen?

Met vriendelijke groet,
{{senderName}}
Boostchamp.org
{{senderEmail}}

Geen interesse? Laat het gerust weten, dan nemen we geen contact meer op.`,

  `Hallo {{sellerName}},

Hoeveel potentiële klanten mist u nu omdat {{productTitle}} niet hoog genoeg in de Bol.com-zoekresultaten staat?

Met de juiste SEO kan dat veranderen. Boostchamp.org biedt nieuwe klanten 25% korting op hun eerste SEO-order. We promoten deze producten nu ook via ons influencernetwerk.

Zullen we in een kort gesprek kijken naar de grootste kansen?

Met vriendelijke groet,
{{senderName}}
Boostchamp.org
{{senderEmail}}

Geen interesse? Laat het gerust weten, dan nemen we geen contact meer op.`,

  `Hallo {{sellerName}},

Concurrenten op Bol.com investeren steeds vaker in betere vindbaarheid. Voor {{productTitle}} kan een SEO-verbetering het verschil maken in de zoekresultaten.

Boostchamp.org geeft u 25% korting op uw eerste SEO-order. Daarnaast promoten we deze producten nu ook via ons influencernetwerk.

Laat u deze kans niet liggen: zullen we snel schakelen?

Met vriendelijke groet,
{{senderName}}
Boostchamp.org
{{senderEmail}}

Geen interesse? Laat het gerust weten, dan nemen we geen contact meer op.`,

  `Hallo {{sellerName}},

Betaalt u al veel aan advertenties op Bol.com? Met sterke organische SEO kan {{productTitle}} structureel beter gevonden worden, zonder dat u volledig afhankelijk blijft van betaalde campagnes.

Boostchamp.org biedt 25% korting op uw eerste SEO-order. We promoten deze producten nu ook via ons influencernetwerk, voor extra zichtbaarheid.

Zullen we de mogelijkheden toelichten?

Met vriendelijke groet,
{{senderName}}
Boostchamp.org
{{senderEmail}}

Geen interesse? Laat het gerust weten, dan nemen we geen contact meer op.`,

  `Hallo {{sellerName}},

Steeds meer verkopers kiezen voor whitelabel-producten met sterke marges. Om die producten zoals {{productTitle}} goed te laten verkopen, is een sterke positie in de zoekresultaten essentieel.

Boostchamp.org helpt u hoger te ranken en geeft 25% korting op uw eerste SEO-order. Daarnaast promoten we deze producten nu ook via ons influencernetwerk.

Interesse in een vrijblijvend voorstel?

Met vriendelijke groet,
{{senderName}}
Boostchamp.org
{{senderEmail}}

Geen interesse? Laat het gerust weten, dan nemen we geen contact meer op.`,

  `Hallo {{sellerName}},

Betere vindbaarheid op Bol.com begint met de juiste SEO. {{productTitle}} van uw winkel heeft de kans om meer organisch verkeer te ontvangen.

Boostchamp.org biedt nieuwe klanten 25% korting op hun eerste SEO-order. We promoten deze producten nu ook via ons influencernetwerk.

Zullen we samen de eerste stappen bespreken?

Met vriendelijke groet,
{{senderName}}
Boostchamp.org
{{senderEmail}}

Geen interesse? Laat het gerust weten, dan nemen we geen contact meer op.`,
];

// Campaign configuration
const CAMPAIGN = {
  keywords: TARGET_KEYWORDS,
  messagesPerKeyword: 4, // Per profile run (fits the 5-min API window)
  messageTemplates: MESSAGE_TEMPLATES.map((content) => ({ enabled: true, content })),
  senderNames: ['Paul'],
  senderEmails: ['contact@boostchamp.org'],
  senderPhones: [],
  subject: SUBJECT,
  sponsoredOnly: false,
  messageSpreadMinutes: 0
};

// Logging
function log(message) {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] ${message}\n`;
  console.log(logMessage.trim());

  // Append to log file
  const fs = require('fs');
  fs.appendFileSync(LOG_FILE, logMessage);
}

// Make API request
function apiRequest(path, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, API_URL);

    const options = {
      hostname: url.hostname,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: REQUEST_TIMEOUT
    };

    if (data) {
      const body = JSON.stringify(data);
      options.headers['Content-Length'] = Buffer.byteLength(body);
    }

    const req = https.request(options, (res) => {
      let responseData = '';

      res.on('data', (chunk) => {
        responseData += chunk;
      });

      res.on('end', () => {
        try {
          const parsed = JSON.parse(responseData);
          resolve(parsed);
        } catch (err) {
          reject(new Error(`Failed to parse response: ${err.message}`));
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout after ' + (REQUEST_TIMEOUT / 1000) + ' seconds'));
    });

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

// Count how many messages were already sent today (daily cap safety)
async function sentTodayCount() {
  try {
    const result = await apiRequest('/api/history?limit=300', 'GET');
    const logs = result.logs || result.campaigns || [];
    const today = new Date().toISOString().slice(0, 10);
    return logs.filter(l => (l.timestamp || '').slice(0, 10) === today && l.status === 'sent').length;
  } catch (e) {
    log(`⚠️ Could not check today's history: ${e.message}`);
    return 0;
  }
}

// Pick keyword by day of year (one keyword per day, rotates through 120+ day pool)
async function pickKeyword() {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  const index = dayOfYear % CAMPAIGN.keywords.length;
  return CAMPAIGN.keywords[index];
}

// Run daily outreach
async function runDailyOutreach() {
  try {
    log('=== Starting Daily Outreach ===');

    // Random human-like delay: 2-25 minutes so send time varies every day
    // (never same minute; cron fires at round hour, this adds jitter)
    // Set NOW=1 to skip the delay (manual catch-up runs)
    if (process.env.NOW !== '1') {
      const delayMs = (2 + Math.floor(Math.random() * 23)) * 60000;
      const scheduledFor = new Date(Date.now() + delayMs).toISOString();
      log(`Random delay: ${delayMs / 60000} min (sending ~${scheduledFor})`);
      await new Promise(resolve => setTimeout(resolve, delayMs));
    } else {
      log('NOW=1 set: skipping jitter for manual run');
    }

    // Daily total cap: 20 messages per day
    const DAILY_CAP = 20;
    const alreadySent = await sentTodayCount();
    if (alreadySent >= DAILY_CAP) {
      log(`⏭️  Already sent ${alreadySent} today. Daily cap (${DAILY_CAP}) reached. Skipping.`);
      process.exit(0);
    }
    const remainingDaily = DAILY_CAP - alreadySent;
    if (remainingDaily < DAILY_CAP) {
      log(`ℹ️  ${alreadySent} sent today already. Sending up to ${remainingDaily} more.`);
    }

    // Per run: 4 messages (fits the 5-min serverless window). A 2nd pass covers
    // profiles that failed, are not logged in to bol.com, or found too few new shops.
    const perProfileMax = 4;
    const passes = 2;

    // Rotate profile order daily so sends don't always concentrate on the same accounts
    const dayIdx = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
    const pool = PROFILES.filter(p => p && !p.includes('PLACEHOLDER'));
    const orderOffset = dayIdx % pool.length;
    const activeProfiles = pool.map((_, i) => pool[(i + orderOffset) % pool.length]);
    let totalSent = alreadySent;

    for (let pass = 1; pass <= passes && totalSent < DAILY_CAP; pass++) {
      if (pass > 1) log(`--- Pass ${pass}: ${totalSent}/${DAILY_CAP} sent so far ---`);
      for (let p = 0; p < activeProfiles.length; p++) {
        if (totalSent >= DAILY_CAP) break;

        const profileId = activeProfiles[p];
        const dailyQuota = Math.min(perProfileMax, remainingDaily - (totalSent - alreadySent));
        if (dailyQuota <= 0) break;

        const keyword = await pickKeyword();
        // Rotate template per profile: 20 profiles / 10 templates = max 2 uses of the same template per day
        const templateIndex = (dayIdx + p) % MESSAGE_TEMPLATES.length;
        const selectedTemplate = MESSAGE_TEMPLATES[templateIndex];

        log(`[Pass ${pass}][Profile ${profileId}] keyword: "${keyword}" template: ${templateIndex + 1}/10 (up to ${dailyQuota} msgs)`);

        const payload = {
          ...CAMPAIGN,
          keywords: [keyword],
          messagesPerKeyword: dailyQuota,
          profileId,
          subject: SUBJECT,
          messageTemplates: [{ enabled: true, content: selectedTemplate }],
        };

        log(`Calling /api/run for ${profileId}...`);
        const result = await apiRequest('/api/run', 'POST', payload);

        const sentMessages = (result.results || []).filter(r => r.status === 'sent');
        const skippedMessages = (result.results || []).filter(r => r.status === 'skipped');
        const failedMessages = (result.results || []).filter(r => r.status === 'failed');

        log(`  → ${sentMessages.length} sent, ${skippedMessages.length} skipped, ${failedMessages.length} failed`);
        sentMessages.forEach(msg => log(`  ✅ Sent to ${msg.seller}`));
        skippedMessages.forEach(msg => log(`  ⏭️  Skipped ${msg.seller}: ${msg.reason}`));
        failedMessages.forEach(msg => log(`  ❌ Failed ${msg.seller}: ${msg.reason}`));

        if (result.error && !result.results) {
          log(`  ⚠️ ${result.error}`);
        }

        totalSent += sentMessages.length;

        // Small human-like pause between profiles
        if (p < activeProfiles.length - 1 && totalSent < DAILY_CAP) {
          const pauseMs = (30 + Math.floor(Math.random() * 60)) * 1000;
          log(`Pausing ${pauseMs / 1000}s between profiles...`);
          await new Promise(resolve => setTimeout(resolve, pauseMs));
        }
      }
    }

    log('=== Daily Outreach Complete ===');
    process.exit(0);

  } catch (error) {
    log(`❌ ERROR: ${error.message}`);
    log(error.stack);
    process.exit(1);
  }
}

// Execute
runDailyOutreach();
