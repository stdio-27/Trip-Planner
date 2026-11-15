import "dotenv/config";
import { createApp } from "../server/app.js";
import { loadData } from "../server/data/index.js";
import { journeyRequest } from "../shared/journeys.js";
import { routeHubs, journeyTiming } from "../shared/journeyTiming.js";
import { demoOptions } from "../server/demoOptions.js";
import { groups } from "../shared/optionsSchema.js";
import fs from "node:fs";
import { readLlmConfig } from "../server/llm/config.js";
const config = readLlmConfig(process.env, {mockMode: ""});
if (config.providers.length !== 1) throw Error("Set LLM_PROVIDERS to exactly one provider for isolated comparison.");
const provider = config.providers[0].name;
const rows = [];
let stage = "";
let attempts = [];
const measuredFetch = async (url, init) => {
  const start = performance.now();
  try {
    const response = await fetch(url, init);
    if (stage === "plan") {
      let validJson = false;
      try {
        const envelope = await response.clone().json();
        const text = envelope.choices?.[0]?.message?.content ?? envelope.candidates?.[0]?.content?.parts?.map(p=>p.text??"").join("");
        // Use strict JSON.parse for the metric; application parsing stays defensive.
        JSON.parse(text); validJson = true;
      } catch {}
      attempts.push({status:response.status, validJson, latencyMs:Math.round(performance.now()-start)});
    }
    return response;
  } catch {
    if(stage === "plan") attempts.push({status:"network/timeout",validJson:false,latencyMs:Math.round(performance.now()-start)});
    throw new TypeError("Upstream network or timeout failure");
  }
};
const data = loadData();
const place = (stateCode, name, lat, lon, airportId, stationCode) => ({
  name, stateCode, lat, lon, airportId: data.airportsById.has(airportId) ? airportId : null,
  stationCode: data.junctionsByCode.has(stationCode) ? stationCode : null,
});
const guwahati = place("18", "Kamrup Metro", 26.18, 91.75, "GAU", "GHY");
const delhi = place("7", "New Delhi", 28.61, 77.2, "DEL", "NDLS");
const mumbai = place("27", "Mumbai", 19.08, 72.88, "BOM", "CSMT");
const jaipur = place("8", "Jaipur", 26.91, 75.79, "JAI", "JP");
const ajmer = place("8", "Ajmer", 26.45, 74.64, null, "AII");
const tonk = place("8", "Tonk", 26.16, 75.79, null, null);
const kishangarh = place("8", "Kishangarh", 26.59, 74.86, "KQH", null);
const kolkata = place("19", "Kolkata", 22.57, 88.36, "CCU", "HWH");
const cases = [
  ["NE to metro", guwahati, delhi, 3, "New Delhi"],
  ["Metro to metro", delhi, mumbai, 3, "Mumbai"],
  ["Small towns", tonk, kishangarh, 3, "Kishangarh"],
  ["Short same-state", jaipur, ajmer, 2, "Ajmer"],
  ["One day", ajmer, kishangarh, 1, "Kishangarh"],
  ["Fourteen days", kolkata, guwahati, 14, "Guwahati"],
];
const requested = process.argv.slice(2).map(Number);
for (const [index, [name, { name: district, ...origin }, { name: _, ...destination }, days, placeName]] of cases.entries()) {
  if (requested.length && !requested.includes(index + 1)) continue;
  const server = createApp({ mockMode: "", fetch: measuredFetch }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/api/";
  const post = async (endpoint, body) => {
    stage = endpoint;
    const r = await fetch(base + endpoint, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(30000),
    });
    return { status: r.status, body: await r.json() };
  };
  const trip = { origin: { ...origin, district }, destination: { ...destination, placeName }, days, currency: "INR",
    adults: 2, children: 1, departurePreference: "morning", returnPreference: "evening" };
  try {
    const start = performance.now();
    const structure = await post("journeys/structure", journeyRequest(trip));
    const route = structure.body.journeys?.[0];
    if (!route) { rows.push({scenario:name,status:structure.status,http:"not called",json:"0/0",days:`${days}/none`,adherence:false,retries:0,latency:0}); console.log(JSON.stringify({ name, routeStatus: structure.status, reason: structure.body.emptyReason ?? structure.body.error })); continue; }
    const timing = journeyTiming(route, "morning", "evening", true);
    const journey = { id: route.id, hubs: routeHubs(route), roundTrip: true, arrival: timing.arrival, leaveBy: timing.leaveBy };
    const opt = index === 0 ? await post("options", trip) : null;
    const opts = opt?.status === 200 ? opt.body : demoOptions({ ...trip, destination: placeName, originCity: district });
    const selections = Object.fromEntries(groups.map((key) => [key, opts[key][0]]));
    attempts = [];
    const planStart = performance.now();
    const result = await post("plan", { ...trip, journey, selections });
    const planLatency = Math.round(performance.now()-planStart);
    rows.push({scenario:name, status:result.status, http:attempts.map(a=>a.status).join(","), json: `${attempts.filter(a=>a.validJson).length}/${attempts.length}`, days:`${days}/${result.body.days?.length ?? "none"}`, adherence:result.status===200 && result.body.days?.length===days, retries:Math.max(0,attempts.length-1), latency:planLatency});
    const fare = index === 0 ? await post("journeys/fares", journeyRequest(trip)) : null;
    const timeMinute = (text = "") => {
      const match = /^([0-2]\d):([0-5]\d)$/.exec(text.trim());
      return match ? Number(match[1]) * 60 + Number(match[2]) : null;
    };
    const invalidTimes = result.body.days?.flatMap((day, i) => day.stops.flatMap((stop) => {
      const minute = timeMinute(stop.time);
      return minute !== null && (
        (i + 1 === timing.arrivalDay && minute < timing.arrivalMinute) ||
        (i + 1 === days && minute >= timing.leaveByMinute))
        ? [{ day: i + 1, time: stop.time, category: stop.category }] : [];
    }));
    console.log(JSON.stringify({ name, from: district, to: placeName, days, routes: structure.body.journeys.length,
      route: route.label, timing, options: opt?.status, fares: fare?.body.fares ? "ok" : fare?.body.faresError,
      flaggedFareLegs: fare?.body.fares ? Object.values(fare.body.fares).filter(row => row.flags?.length).length : null, status: result.status, returnedDays: result.body.days?.length, error: result.body.error,
      invalidTimes, seconds: +((performance.now() - start) / 1000).toFixed(1) }));
  } catch (error) { rows.push({scenario:name,status:"failed",http:"unverified",json:"unverified",days:`${days}/none`,adherence:false,retries:"unverified",latency:"unverified"}); console.log(JSON.stringify({ name, error: "Scenario failed" })); }
  finally { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
}

const file = `docs/LLM_COMPARISON.${provider}.md`;
fs.writeFileSync(file, `# ${provider} live comparison

Run: ${new Date().toISOString()}. Model: ${config.providers[0].model}. Provider timeout: ${config.timeoutMs} ms.

| Scenario | App HTTP | Upstream HTTP | Strict valid JSON / attempts | Requested / returned days | Exact count | Retries | Plan latency ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
` + rows.map(r=>`| ${r.scenario} | ${r.status} | ${r.http} | ${r.json} | ${r.days} | ${r.adherence} | ${r.retries} | ${r.latency} |`).join("\n") + "\n");
console.log(`Saved ${file}`);
