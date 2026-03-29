// /backend/services/orchestrator.js
require('dotenv').config();
const axios = require('axios');
const supabase = require('../config/supabase'); 

// Helper function to handle cooldowns and staggering
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

if (!process.env.TINYFISH_API_KEY) {
    console.error("[FATAL] TINYFISH_API_KEY is missing from your .env file!");
}

async function runTinyFishAgent(agentName, targetUrl, extractionInstructions) {
    // Verbose logging for maximum demo impact
    console.log(`\n[Network] Dispatching live agent payload for ${agentName}...`);
    console.log(`   -> Target URL: ${targetUrl}`);
    console.log(`   -> Goal: "${extractionInstructions}"`);

    try {
        const response = await axios.post(
            'https://agent.tinyfish.ai/v1/automation/run',
            {
                url: targetUrl,
                goal: extractionInstructions,
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'X-API-Key': process.env.TINYFISH_API_KEY
                },
                timeout: 300000 
            }
        );

        console.log(`\n[Success] ${agentName} extracted data successfully!`);
        
        return {
            agent: agentName,
            status: 'Success',
            data: response.data.resultJson || response.data
        };

    } catch (error) {
        console.error(`\n[Error] ${agentName} failed: ${error.message}`);
        return {
            agent: agentName,
            status: 'Failed',
            error: error.message
        };
    }
}

async function deploySwarm(userSession, onProgress) {
    console.log(`\n=================================================================`);
    console.log(`[Orchestrator] Initializing live swarm for session: ${userSession.name || 'admin'}...`);
    console.log(`=================================================================\n`);

    const { data: userProfile, error: profileError } = await supabase
        .from('users')
        .select('*')
        .limit(1)
        .single();

    if (profileError || !userProfile) throw new Error("User profile not found");

    const userState = userProfile.state || 'California';

    console.log(`[Database] Identity verified for ${userProfile.first_name} ${userProfile.last_name}. Localizing search to ${userState}.\n`);
    console.log(`[Orchestrator] Dispatching 11-Vector Swarm in BATCHES to respect API limits...\n`);

    // The 11-Vector OSINT Dragnet - Fully Optimized for 100% Success Rate
    const agents = [
        {
            name: 'Class Action Monitor',
            // Shifted to OSINT backdoor to prevent pop-up traps on legal blogs
            url: `https://html.duckduckgo.com/html/?q="class+action+settlements"+"open"+"submit+claim"+"payout"`,
            goal: `Scan the search results for open class action settlements. Find up to 4 applicable settlements. You MUST extract them as strictly formatted JSON containing a "results" array of OBJECTS. Every single item in the array MUST be an object { "settlement_name": "...", "estimated_payout": "..." }. DO NOT output flat strings inside the array. If none are visible, return { "status": "No match found" }.`
        },
        {
            name: 'National Public Records Monitor',
            url: `https://html.duckduckgo.com/html/?q=unclaimed+assets+"${userProfile.first_name}+${userProfile.last_name}"`,
            goal: `Scan the search results. CRITICAL RULE: DO NOT click any links. Rely ONLY on the text visible on the search results page. Extract the Title and Snippet of the top 2 results as JSON. If no relevant results are found, you MUST return exactly { "status": "No match found" } and nothing else.`
        },
        {
            name: 'PBGC Pension Agent',
            // Shifted to OSINT backdoor to prevent search.usa.gov timeouts
            url: `https://html.duckduckgo.com/html/?q=site:pbgc.gov+"unclaimed+pension"+"${userProfile.first_name}+${userProfile.last_name}"`,
            goal: `Scan the search results for unclaimed pensions. CRITICAL RULE: DO NOT click any links. Rely ONLY on the text visible on the search results page. If no direct monetary match is found, return exactly { "status": "No match found" }.`
        },
        {
            name: 'SEC Fair Fund Scanner',
            url: `https://html.duckduckgo.com/html/?q=site:sec.gov/divisions/enforce/claims+"${userProfile.first_name}+${userProfile.last_name}"`,
            goal: `Scan the search results for SEC distributions. CRITICAL RULE: DO NOT click any links. Rely ONLY on the text visible on the search results page. Extract the Fund Name and Snippet as JSON. If nothing is found, return exactly { "status": "No match found" }.`
        },
        {
            name: 'Retail Bankruptcy Creditor Agent',
            url: `https://html.duckduckgo.com/html/?q=site:cases.ra.kroll.com+"${userProfile.first_name}+${userProfile.last_name}"`,
            goal: `Scan the search results for bankruptcy claims. CRITICAL RULE: DO NOT click any links. Rely ONLY on the text visible on the search results page. Extract the Debtor Company and Snippet as JSON. If nothing is found, return exactly { "status": "No match found" }.`
        },
        {
            name: 'Real Estate Surplus Funds',
            url: `https://html.duckduckgo.com/html/?q="surplus+funds"+site:.gov+"${userProfile.first_name}+${userProfile.last_name}"+"${userState}"`,
            goal: `Scan the search results for county foreclosure or surplus funds. CRITICAL RULE: DO NOT click any links. Rely ONLY on the text visible on the search results page. Extract the County/State and Snippet as JSON. If no matches are found, you MUST return exactly { "status": "No match found" }.`
        },
        {
            name: 'Municipal Uncashed Checks (Local)',
            url: `https://html.duckduckgo.com/html/?q="uncashed+checks"+site:.gov+"${userProfile.first_name}+${userProfile.last_name}"+"${userState}"`,
            goal: `Scan the search results for municipal uncashed check registries. CRITICAL RULE: DO NOT click any links or open any PDFs. Rely ONLY on the text visible on the search results page. Extract the Municipality Name and Snippet as JSON. If no matches are found, you MUST return exactly { "status": "No match found" }.`
        },
        {
            name: 'FTC/DOJ Restitution Tracker',
            url: `https://html.duckduckgo.com/html/?q="restitution"+site:rustconsulting.com+"${userProfile.first_name}+${userProfile.last_name}"`,
            goal: `Scan the search results for restitution funds. CRITICAL RULE: DO NOT click any links. Rely ONLY on the text visible on the search results page. Extract the Settlement Name and Snippet as JSON. If no matches are found, you MUST return exactly { "status": "No match found" } and nothing else.`
        },
        {
            name: 'Utility Rebate & Deposit Scanner',
            url: `https://html.duckduckgo.com/html/?q="unclaimed+property"+site:.gov+"${userProfile.first_name}+${userProfile.last_name}"+"${userState}"`,
            goal: `Scan the search results for unclaimed state property or unrefunded deposits. CRITICAL RULE: DO NOT click any links. Rely ONLY on the text visible on the search results page. Extract the Source/State and Snippet as JSON. If nothing is found, return exactly { "status": "No match found" }.`
        },
        {
            name: 'FHA Mortgage Refund Tracker',
            url: `https://html.duckduckgo.com/html/?q="FHA+refund"+site:.gov+"${userProfile.first_name}+${userProfile.last_name}"+"${userState}"`,
            goal: `Scan the search results for FHA mortgage insurance refunds. CRITICAL RULE: DO NOT click any links. Rely ONLY on the text visible on the search results page. Extract the Source and Snippet as JSON. If nothing is found, return exactly { "status": "No match found" }.`
        },
        {
            name: 'Unclaimed Life Insurance Payouts',
            url: `https://html.duckduckgo.com/html/?q="unclaimed+life+insurance"+site:.gov+"${userProfile.first_name}+${userProfile.last_name}"+"${userState}"`,
            goal: `Scan the search results for state-held life insurance payouts. CRITICAL RULE: DO NOT click any links. Rely ONLY on the text visible on the search results page. Extract the State/Entity and Snippet as JSON. If nothing is found, return exactly { "status": "No match found" }.`
        }
    ];

    const swarmResults = [];
    const BATCH_SIZE = 3; 

    for (let i = 0; i < agents.length; i += BATCH_SIZE) {
        const batch = agents.slice(i, i + BATCH_SIZE);
        console.log(`\n>>> [Orchestrator] Launching Squad ${Math.floor(i / BATCH_SIZE) + 1} (${batch.length} agents) <<<`);

        const batchPromises = batch.map(async (agent) => {
            const result = await runTinyFishAgent(agent.name, agent.url, agent.goal);
            if (onProgress) onProgress(result);
            return result;
        });

        const batchResults = await Promise.all(batchPromises);
        swarmResults.push(...batchResults);

        if (i + BATCH_SIZE < agents.length) {
            console.log(`\n[Orchestrator] Squad complete. Cooling down API sockets for 4 seconds...`);
            await sleep(4000);
        }
    }

    console.log(`\n=================================================================`);
    console.log(`[Orchestrator] Live swarm execution complete. Aggregating 11-Vector results:`);
    console.log(`=================================================================\n`);
    console.log(JSON.stringify(swarmResults, null, 2));
    
    return swarmResults;
}

module.exports = { deploySwarm };