/* ==========================================================================
   UK Verified Reference Datasets & Offline Emergency Guidance
   Sources: UK Gov Prepare, UK CMOs (OGL v3.0), NHS, British Red Cross,
   ONR, Ofgem, Environment Agency — 100% Free & Non-Commercial
   ========================================================================== */

(function () {
  window.HEB = window.HEB || {};
  window.HEB.VERSION = "1.1.2";

  // 13 Toggleable Guide Sections (Data Source URLs sits immediately before Printable Extras)
  const SECTIONS = [
    {
      id: "first10",
      num: "01",
      title: "The first 10 minutes",
      short: "First 10 mins",
      desc: "Immediate life-safety triage for power cuts, floods, fires, and medical emergencies."
    },
    {
      id: "firstAid",
      num: "02",
      title: "First aid",
      short: "First aid",
      desc: "Offline CPR, choking, severe bleeding, burns, sepsis red flags, head injury, and anaphylaxis."
    },
    {
      id: "localDirectory",
      num: "03",
      title: "Local area, maps, and emergency directory",
      short: "Local directory",
      desc: "Street map, nearest A&E, GPs, pharmacies, police, fire, council, utilities, and FM radio frequencies."
    },
    {
      id: "hazards",
      num: "04",
      title: "Hazards, flood risk, and shelter zones",
      short: "Hazards and shelter",
      desc: "2, 5, and 10 mile ring map, ONR nuclear and industrial sites, prevailing wind, and flood gauges."
    },
    {
      id: "procedures",
      num: "05",
      title: "Specific UK emergency procedures",
      short: "What to do",
      desc: "Action plans for power outages, water loss, storms, floods, fire, chemical plumes, and radiation."
    },
    {
      id: "waterFood",
      num: "06",
      title: "Water, food, and sanitation",
      short: "Water and food",
      desc: "Nearby potential water sources, 2-step purification technical diagrams, food safety, and off-grid toilet."
    },
    {
      id: "warmthRadio",
      num: "07",
      title: "Warmth, light, and emergency radio",
      short: "Warmth and radio",
      desc: "Safe off-grid heating, carbon monoxide warnings, lighting, and local/national BBC FM frequencies."
    },
    {
      id: "cmoScripts",
      num: "08",
      title: "UK Government power outage radio scripts",
      short: "UK CMO radio scripts",
      desc: "Official UK Chief Medical Officers broadcast guidance for a national power outage (water, food, extreme cold and heat)."
    },
    {
      id: "routes",
      num: "09",
      title: "Walking routes to loved ones",
      short: "Loved-one routes",
      desc: "Custom named destinations with motorway-free walking maps, pace/stopover tables, and optional driving routes."
    },
    {
      id: "weather",
      num: "10",
      title: "Local weather profile and 10-year extremes",
      short: "Weather history",
      desc: "10-year local temperature, wind gust, and rainfall extremes plus a month-by-month kit check calendar."
    },
    {
      id: "checklists",
      num: "11",
      title: "Preparedness checklists",
      short: "Checklists",
      desc: "Printable checklists (aligned with British Red Cross 72-hour guidance) for home, first aid, grab bag, and car."
    },
    {
      id: "dataSourcesList",
      num: "12",
      title: "Data sources and reference URLs",
      short: "Data sources",
      desc: "Complete list of public UK APIs, official registries, and reference URLs used to build this handbook."
    },
    {
      id: "extras",
      num: "13",
      title: "Printable extras: fridge sheet and wallet cards",
      short: "Fridge and cards",
      desc: "Tear-out 1-page fridge quick-reference sheet, cut-out wallet cards, and blank meeting plan."
    }
  ];

  // Data Sources Registry (all toggleable in Settings with Select All)
  const DATA_SOURCES = [
    {
      id: "postcodesIo",
      name: "Postcodes.io",
      kind: "Live API",
      url: "https://api.postcodes.io",
      desc: "Resolves UK postcodes to exact coordinates, local authority, NHS region, and UK nation."
    },
    {
      id: "nesoDno",
      name: "NESO Carbon Intensity API (DNO Lookup)",
      kind: "Live API",
      url: "https://api.carbonintensity.org.uk",
      desc: "Maps Great Britain outward postcodes to their regional Electricity Distribution Network Operator (DNO) MPAN code (10–23)."
    },
    {
      id: "nominatim",
      name: "OpenStreetMap Nominatim",
      kind: "Live API",
      url: "https://nominatim.openstreetmap.org",
      desc: "Geocodes UK cities and towns to their centre point when no postcode is entered."
    },
    {
      id: "overpass",
      name: "OpenStreetMap Overpass API",
      kind: "Live API",
      url: "https://overpass-api.de",
      desc: "Finds nearby A&E hospitals, GPs, pharmacies, police/fire stations, water sources, and industrial sites."
    },
    {
      id: "policeUk",
      name: "Data.police.uk",
      kind: "Live API",
      url: "https://data.police.uk",
      desc: "Identifies your local UK neighbourhood policing team, police force, and official contact link."
    },
    {
      id: "openMeteo",
      name: "Open-Meteo Weather & 10-Year Archive",
      kind: "Live API",
      url: "https://open-meteo.com",
      desc: "Provides local prevailing wind direction (for plume safety) and 10-year severe weather extremes."
    },
    {
      id: "eaFlood",
      name: "Environment Agency Flood Monitoring",
      kind: "Live API",
      url: "https://environment.data.gov.uk/flood-monitoring",
      desc: "Checks live flood alerts and nearby river/sea gauges in England (with automatic retry and regional Floodline fallback)."
    },
    {
      id: "osrmRouting",
      name: "OSM / OSRM Routing Engine",
      kind: "Live API",
      url: "https://routing.openstreetmap.de",
      desc: "Calculates walking routes (avoiding motorways) and optional driving routes to loved ones."
    },
    {
      id: "mapTiles",
      name: "Esri & OpenStreetMap Humanitarian Map Tiles",
      kind: "Live API",
      url: "https://server.arcgisonline.com",
      desc: "Renders crisp UK street maps, 2/5/10-mile hazard ring maps, and route maps directly in local browsers."
    },
    {
      id: "onrNuclear",
      name: "ONR UK Licensed Nuclear Sites",
      kind: "Official UK Reference",
      url: "https://www.onr.org.uk",
      desc: "Verified coordinates of UK civil and defence nuclear sites for distance, bearing, and prevailing-wind checks."
    },
    {
      id: "ukUtilities",
      name: "UK Statutory Utilities & BBC FM Radio Directory",
      kind: "Official UK Reference",
      url: "https://prepare.campaign.gov.uk",
      desc: "Regional electricity DNOs (105), gas emergency, water companies, floodlines, and BBC FM emergency frequencies."
    },
    {
      id: "ukGuidance",
      name: "UK Gov Prepare & NHS First Aid Reference",
      kind: "Official UK Reference",
      url: "https://www.nhs.uk/conditions/first-aid/",
      desc: "Verified offline first aid, triage, water purification, shelter, and warmth guidance."
    },
    {
      id: "redCross72h",
      name: "British Red Cross: Prepare Your Home for 72 Hours",
      kind: "Official UK Reference",
      url: "https://www.redcross.org.uk/get-help/prepare-for-emergencies/how-to-prepare-your-home-for-72-hours",
      desc: "72-hour household preparedness checklists, neighbour check-ins, water-saving supplies, and 6-month kit rotation."
    },
    {
      id: "ukCmoScripts",
      name: "UK Chief Medical Officers Power Outage Radio Scripts",
      kind: "Official UK Reference",
      url: "https://www.gov.uk/government/publications/public-health-advice-from-uk-cmos-during-a-national-power-outage",
      desc: "Official GOV.UK broadcast scripts from the 4 UK CMOs for water, sanitation, food, and extreme weather during a national blackout."
    }
  ];

  // ONR Licensed UK Nuclear Sites (Civil & Defence)
  const ONR_NUCLEAR_SITES = [
    { name: "Hinkley Point B & C", operator: "EDF Energy", lat: 51.2089, lon: -3.1303, type: "Nuclear Power Station", depzKm: 3.5 },
    { name: "Sizewell B", operator: "EDF Energy", lat: 52.2145, lon: 1.6203, type: "Nuclear Power Station", depzKm: 2.4 },
    { name: "Heysham 1 & 2", operator: "EDF Energy", lat: 54.0289, lon: -2.9161, type: "Nuclear Power Station", depzKm: 3.0 },
    { name: "Hartlepool", operator: "EDF Energy", lat: 54.6350, lon: -1.1808, type: "Nuclear Power Station", depzKm: 3.0 },
    { name: "Torness", operator: "EDF Energy", lat: 55.9686, lon: -2.4089, type: "Nuclear Power Station", depzKm: 3.0 },
    { name: "Dungeness B (Defuelling)", operator: "EDF Energy", lat: 50.9139, lon: 0.9639, type: "Nuclear Site (Defuelling)", depzKm: 2.4 },
    { name: "Hunterston B (Defuelling)", operator: "EDF Energy", lat: 55.7225, lon: -4.8906, type: "Nuclear Site (Defuelling)", depzKm: 2.4 },
    { name: "Sellafield", operator: "Sellafield Ltd", lat: 54.4205, lon: -3.4975, type: "Nuclear Reprocessing / Storage", depzKm: 5.0 },
    { name: "AWE Aldermaston", operator: "AWE plc", lat: 51.3672, lon: -1.1475, type: "Defence Nuclear Facility", depzKm: 3.16 },
    { name: "AWE Burghfield", operator: "AWE plc", lat: 51.4075, lon: -1.0236, type: "Defence Nuclear Facility", depzKm: 3.16 },
    { name: "HMNB Devonport", operator: "Babcock / MOD", lat: 50.3845, lon: -4.1856, type: "Nuclear Submarine Base", depzKm: 2.0 },
    { name: "HMNB Clyde (Faslane)", operator: "MOD", lat: 56.0672, lon: -4.8194, type: "Nuclear Submarine Base", depzKm: 2.0 },
    { name: "BAE Systems Barrow", operator: "BAE Systems", lat: 54.1086, lon: -3.2356, type: "Nuclear Submarine Shipyard", depzKm: 1.5 },
    { name: "Springfields", operator: "Westinghouse", lat: 53.7764, lon: -2.8058, type: "Nuclear Fuel Fabrication", depzKm: 1.5 },
    { name: "Capenhurst", operator: "Urenco UK", lat: 53.2644, lon: -2.9506, type: "Uranium Enrichment", depzKm: 1.0 },
    { name: "Dounreay", operator: "NRS (Decommissioning)", lat: 58.5786, lon: -3.7494, type: "Decommissioning Site", depzKm: 1.5 },
    { name: "Wylfa", operator: "NRS (Decommissioning)", lat: 53.4167, lon: -4.4833, type: "Decommissioning Site", depzKm: 1.5 },
    { name: "Oldbury", operator: "NRS (Decommissioning)", lat: 51.6478, lon: -2.5711, type: "Decommissioning Site", depzKm: 1.5 },
    { name: "Bradwell", operator: "NRS (Decommissioning)", lat: 51.7417, lon: 0.8969, type: "Decommissioning Site", depzKm: 1.5 },
    { name: "Harwell Campus", operator: "NRS", lat: 51.5747, lon: -1.3142, type: "Nuclear Research / Storage", depzKm: 1.0 }
  ];

  // Official NESO Carbon Intensity Region ID (1-14) -> GB DNO MPAN Distributor ID (10-23)
  const NESO_REGION_TO_DNO = {
    1:  { code: "17", operator: "SSEN (North of Scotland)", regionName: "North Scotland" },
    2:  { code: "18", operator: "SP Energy Networks (Central & Southern Scotland)", regionName: "South Scotland" },
    3:  { code: "16", operator: "Electricity North West", regionName: "North West England" },
    4:  { code: "15", operator: "Northern Powergrid (North East)", regionName: "North East England" },
    5:  { code: "23", operator: "Northern Powergrid (Yorkshire)", regionName: "Yorkshire" },
    6:  { code: "13", operator: "SP Energy Networks (Merseyside & North Wales)", regionName: "North Wales & Merseyside" },
    7:  { code: "21", operator: "National Grid Electricity Distribution (South Wales)", regionName: "South Wales" },
    8:  { code: "14", operator: "National Grid Electricity Distribution (West Midlands)", regionName: "West Midlands" },
    9:  { code: "11", operator: "National Grid Electricity Distribution (East Midlands)", regionName: "East Midlands" },
    10: { code: "10", operator: "UK Power Networks (Eastern England)", regionName: "East England" },
    11: { code: "22", operator: "National Grid Electricity Distribution (South West)", regionName: "South West England" },
    12: { code: "20", operator: "SSEN (Southern England)", regionName: "South England" },
    13: { code: "12", operator: "UK Power Networks (London)", regionName: "London" },
    14: { code: "19", operator: "UK Power Networks (South East England)", regionName: "South East England" }
  };

  // UK Household Utility Identifiers (where to find them on bills or online)
  const UK_UTILITY_CODES = [
    {
      utility: "Power",
      code: "Electricity Supply Number / MPAN (Meter Point Administration Number)",
      purpose: "Unique 21-digit reference identifying your electricity supply (bottom row of 13 digits is the core MPAN).",
      whereToFind: "Inside the rectangular 'S' box on your electricity bill or supplier online account, or via your DNO (dial 105 / powercut105.com)."
    },
    {
      utility: "Power",
      code: "DNO (Distribution Network Operator) code",
      purpose: "Identifies which regional network operator owns the cables and poles supplying your home (e.g. 10 to 23 in GB).",
      whereToFind: "The first 2 digits of the bottom row of your MPAN 'S' box on your electricity bill, or by postcode at powercut105.com."
    },
    {
      utility: "Power",
      code: "Rota block code",
      purpose: "Identifies your local electricity network substation connection, used during planned rolling power outages (rota disconnections) to announce scheduled cut and restoration times.",
      whereToFind: "Printed on your electricity bill (often near the MPAN box) or by entering your postcode at powercut105.com or your DNO website."
    },
    {
      utility: "Gas",
      code: "Gas Meter Point Reference Number (MPRN)",
      purpose: "Unique 6 to 10 digit reference identifying the gas supply pipe to your property (different from your meter serial number).",
      whereToFind: "Printed on your gas bill or supplier online account, or online at findmysupplier.energy (0870 608 1524)."
    }
  ];

  // National Emergency Numbers
  const UK_NATIONAL_NUMBERS = [
    { service: "Emergency (Police, Fire, Ambulance, Coastguard)", number: "999 or 112", note: "Free 24/7. If unable to speak on a mobile, dial 999 then press 55 (Silent Solution)." },
    { service: "NHS Urgent Medical Advice", number: "111", note: "Free 24/7 medical advice when it is not a life-threatening emergency." },
    { service: "Electricity Power Cut (National)", number: "105", note: "Free 24/7. Routes directly to your local Distribution Network Operator." },
    { service: "National Gas Emergency (GB)", number: "0800 111 999", note: "Free 24/7 if you smell gas or suspect carbon monoxide. (NI: 0800 002 001)." },
    { service: "Police Non-Emergency", number: "101", note: "For reporting non-urgent incidents or local safety updates." },
    { service: "Floodline (England, Scotland & Wales)", number: "0345 988 1188", note: "24/7 flood warnings and advice. (NI Flooding Incident Line: 0300 2000 100)." }
  ];

  // National power-resilient emergency radio (always includes explicit FM frequencies)
  const BBC_NATIONAL_EMERGENCY_RADIO = "BBC Radio 2 (88–91 FM) and BBC Radio 4 (92–95 FM / 198 kHz LW)";

  // First Aid Provenance (MUST be re-checked against live NHS.uk pages on every rebuild)
  const FIRST_AID_METADATA = {
    source: "NHS.uk First Aid (nhs.uk/conditions/first-aid) & UK Chief Medical Officers (GOV.UK)",
    retrievedDate: "15 December 2026",
    url: "https://www.nhs.uk/conditions/first-aid/"
  };

  // Official UK nation flood portals (all verified HTTP 200)
  const UK_FLOOD_PORTALS = {
    England: {
      authority: "Environment Agency",
      phone: "0345 988 1188",
      url: "https://check-for-flooding.service.gov.uk/",
      label: "check-for-flooding.service.gov.uk"
    },
    Scotland: {
      authority: "SEPA (Scottish Environment Protection Agency)",
      phone: "0345 988 1188",
      url: "https://myfloodline.sepa.scot/",
      label: "myfloodline.sepa.scot (and sepa.org.uk)"
    },
    Wales: {
      authority: "Natural Resources Wales (NRW)",
      phone: "0345 988 1188",
      url: "https://naturalresources.wales/flooding",
      label: "naturalresources.wales/flooding"
    },
    "Northern Ireland": {
      authority: "Department for Infrastructure (NI)",
      phone: "0300 2000 100",
      url: "https://www.infrastructure-ni.gov.uk/topics/rivers-and-flooding",
      label: "infrastructure-ni.gov.uk/topics/rivers-and-flooding"
    }
  };

  // Lookup Regional DNO, Water Company, Flood Authority, and BBC Radio (Every station includes explicit FM frequency)
  function lookupRegionalServices(country, region, adminDistrict) {
    const c = (country || "England").toLowerCase();
    const r = (region || "").toLowerCase();
    const d = (adminDistrict || "").toLowerCase();

    if (c.includes("scotland")) {
      return {
        nation: "Scotland",
        dno: "SP Energy Networks (Central/South) or SSEN (North)",
        dnoReporting: "Phone: 105 (free) or 0800 092 9290 (SPEN) / 0800 300 999 (SSEN). Online: spenergynetworks.co.uk or powertrack.ssen.co.uk",
        gas: "0800 111 999 (SGN)",
        water: "Scottish Water, 0800 077 8778",
        floodAuthority: "SEPA Floodline",
        floodPhone: "0345 988 1188",
        floodUrl: UK_FLOOD_PORTALS.Scotland.url,
        floodWeb: UK_FLOOD_PORTALS.Scotland.label,
        bbcLocal: "BBC Radio Scotland (92.4–94.7 FM / 810 MW / DAB)",
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }
    if (c.includes("wales")) {
      return {
        nation: "Wales",
        dno: "National Grid Electricity Distribution (South) or SP Energy Networks (North)",
        dnoReporting: "Phone: 105 or 0800 6783 105 (NGED) / 0800 001 5400 (SPEN). SMS (NGED): 07893 910 099 (text 'Power Cut [POSTCODE & HOUSE NAME/NUMBER]'). Online: powercuts.nationalgrid.co.uk or spenergynetworks.co.uk",
        gas: "0800 111 999 (Wales & West Utilities)",
        water: "Dwr Cymru Welsh Water, 0800 052 0130 (or Hafren Dyfrdwy)",
        floodAuthority: "Natural Resources Wales Floodline",
        floodPhone: "0345 988 1188",
        floodUrl: UK_FLOOD_PORTALS.Wales.url,
        floodWeb: UK_FLOOD_PORTALS.Wales.label,
        bbcLocal: "BBC Radio Wales (95.9 / 103.9 FM / DAB) and BBC Radio Cymru (92.4–104.3 FM)",
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }
    if (c.includes("northern ireland")) {
      return {
        nation: "Northern Ireland",
        dno: "NIE Networks",
        dnoReporting: "Phone: 03457 643 643. Online: powercheck.nienetworks.co.uk",
        gas: "0800 002 001 (Northern Ireland Gas Emergency)",
        water: "NI Water, 03457 440 088",
        floodAuthority: "NI Flooding Incident Line",
        floodPhone: "0300 2000 100",
        floodUrl: UK_FLOOD_PORTALS["Northern Ireland"].url,
        floodWeb: UK_FLOOD_PORTALS["Northern Ireland"].label,
        bbcLocal: "BBC Radio Ulster (92.4–95.4 FM / DAB) and BBC Radio Foyle (93.1 FM)",
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }

    if (r.includes("london")) {
      return {
        nation: "England",
        dno: "UK Power Networks (London)",
        dnoReporting: "Phone: 105 (free) or 0800 31 63 105. Online: ukpowernetworks.co.uk/power-cut",
        gas: "0800 111 999 (Cadent / SGN)",
        water: "Thames Water, 0800 714 614 (or Affinity Water)",
        floodAuthority: "Environment Agency Floodline",
        floodPhone: "0345 988 1188",
        bbcLocal: "BBC Radio London (94.9 FM / DAB)",
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }
    if (r.includes("south east")) {
      let localRadio = "BBC Radio Berkshire (104.1 / 104.4 FM), BBC Radio Oxford (95.2 FM), BBC Radio Solent (96.1 FM), or BBC Radio Kent (96.7 / 104.2 FM)";
      if (d.includes("reading") || d.includes("berkshire") || d.includes("wokingham") || d.includes("bracknell")) {
        localRadio = "BBC Radio Berkshire (104.1 / 104.4 FM / DAB)";
      } else if (d.includes("oxford")) {
        localRadio = "BBC Radio Oxford (95.2 FM / DAB)";
      } else if (d.includes("brighton") || d.includes("sussex")) {
        localRadio = "BBC Radio Sussex (95.3 / 104.5 FM / DAB)";
      } else if (d.includes("kent") || d.includes("canterbury") || d.includes("maidstone")) {
        localRadio = "BBC Radio Kent (96.7 / 104.2 FM / DAB)";
      } else if (d.includes("surrey") || d.includes("guildford")) {
        localRadio = "BBC Radio Surrey (104.0 / 104.6 FM / DAB)";
      }
      return {
        nation: "England",
        dno: "SSEN or UK Power Networks",
        dnoReporting: "Phone: 105 (free) or 0800 31 63 105 (UKPN). Online: powertrack.ssen.co.uk or ukpowernetworks.co.uk/power-cut",
        gas: "0800 111 999 (SGN)",
        water: "Thames Water (0800 714 614) or Southern Water (0330 303 0368)",
        floodAuthority: "Environment Agency Floodline",
        floodPhone: "0345 988 1188",
        bbcLocal: localRadio,
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }
    if (r.includes("south west")) {
      return {
        nation: "England",
        dno: "National Grid Electricity Distribution (South West) or SSEN",
        dnoReporting: "Phone: 105 or 0800 6783 105. SMS (NGED): 07893 910 099 (text 'Power Cut [POSTCODE & HOUSE NAME/NUMBER]'). Online: powercuts.nationalgrid.co.uk or powertrack.ssen.co.uk",
        gas: "0800 111 999 (Wales & West Utilities)",
        water: "South West Water (0344 346 2020) or Wessex Water (0345 600 4600)",
        floodAuthority: "Environment Agency Floodline",
        floodPhone: "0345 988 1188",
        bbcLocal: "BBC Radio Bristol (94.9 FM), BBC Radio Devon (103.4 FM), BBC Radio Cornwall (95.2 / 103.9 FM), or BBC Radio Somerset (95.5 FM)",
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }
    if (r.includes("east of england")) {
      return {
        nation: "England",
        dno: "UK Power Networks (Eastern)",
        dnoReporting: "Phone: 105 (free) or 0800 31 63 105. Online: ukpowernetworks.co.uk/power-cut",
        gas: "0800 111 999 (Cadent)",
        water: "Anglian Water, 03457 145 145 (or Affinity / Essex & Suffolk Water)",
        floodAuthority: "Environment Agency Floodline",
        floodPhone: "0345 988 1188",
        bbcLocal: "BBC Radio Cambridgeshire (95.7 / 96.0 FM), BBC Radio Norfolk (95.1 FM), BBC Radio Suffolk (103.9 FM), or BBC Essex (95.3 / 103.5 FM)",
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }
    if (r.includes("west midlands")) {
      let localRadio = "BBC Radio WM (95.6 FM), BBC Radio Stoke (94.6 / 104.1 FM), BBC CWR (94.8 / 103.7 FM), or BBC Radio Shropshire (96.0 FM)";
      if (d.includes("lichfield") || d.includes("stafford") || d.includes("tamworth") || d.includes("cannock") || d.includes("stoke") || d.includes("burton")) {
        localRadio = "BBC Radio Stoke (94.6 / 104.1 FM / DAB) and BBC Radio WM (95.6 FM / DAB)";
      } else if (d.includes("birmingham") || d.includes("wolverhampton") || d.includes("walsall") || d.includes("dudley") || d.includes("solihull")) {
        localRadio = "BBC Radio WM (95.6 FM / DAB)";
      } else if (d.includes("coventry") || d.includes("warwick") || d.includes("stratford")) {
        localRadio = "BBC CWR (94.8 / 103.7 FM / DAB)";
      } else if (d.includes("worcester") || d.includes("hereford")) {
        localRadio = "BBC Hereford & Worcester (94.7 / 104.0 FM / DAB)";
      }
      return {
        nation: "England",
        dno: "National Grid Electricity Distribution (West Midlands)",
        dnoReporting: "Phone: 105 or 0800 6783 105. SMS: 07893 910 099 (text 'Power Cut [POSTCODE & HOUSE NAME/NUMBER]'). Online: powercuts.nationalgrid.co.uk",
        gas: "0800 111 999 (Cadent)",
        water: "South Staffs Water (0800 389 1011) or Severn Trent Water (0800 783 4444)",
        floodAuthority: "Environment Agency Floodline",
        floodPhone: "0345 988 1188",
        bbcLocal: localRadio,
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }
    if (r.includes("east midlands")) {
      return {
        nation: "England",
        dno: "National Grid Electricity Distribution (East Midlands)",
        dnoReporting: "Phone: 105 or 0800 6783 105. SMS: 07893 910 099 (text 'Power Cut [POSTCODE & HOUSE NAME/NUMBER]'). Online: powercuts.nationalgrid.co.uk",
        gas: "0800 111 999 (Cadent)",
        water: "Severn Trent Water (0800 783 4444) or Anglian Water (03457 145 145)",
        floodAuthority: "Environment Agency Floodline",
        floodPhone: "0345 988 1188",
        bbcLocal: "BBC Radio Nottingham (103.8 FM), BBC Radio Leicester (104.9 FM), BBC Radio Derby (104.5 FM), or BBC Radio Lincolnshire (94.9 FM)",
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }
    if (r.includes("yorkshire")) {
      return {
        nation: "England",
        dno: "Northern Powergrid (Yorkshire)",
        dnoReporting: "Phone: 105 (free). Online: northernpowergrid.com/power-cuts",
        gas: "0800 111 999 (Northern Gas Networks)",
        water: "Yorkshire Water, 0345 124 2424",
        floodAuthority: "Environment Agency Floodline",
        floodPhone: "0345 988 1188",
        bbcLocal: "BBC Radio York (103.7 / 104.3 FM), BBC Radio Leeds (92.4 FM), BBC Radio Sheffield (88.6 / 104.1 FM), or BBC Radio Humberside (95.9 FM)",
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }
    if (r.includes("north west")) {
      return {
        nation: "England",
        dno: "Electricity North West or SP Energy Networks",
        dnoReporting: "Phone: 105 (free) or 0800 195 4141 (ENWL). Online: enwl.co.uk/power-cuts or spenergynetworks.co.uk",
        gas: "0800 111 999 (Cadent)",
        water: "United Utilities, 0345 672 3723",
        floodAuthority: "Environment Agency Floodline",
        floodPhone: "0345 988 1188",
        bbcLocal: "BBC Radio Manchester (95.1 FM), BBC Radio Merseyside (95.8 FM), BBC Radio Lancashire (95.5 / 103.9 FM), or BBC Radio Cumbria (95.6 FM)",
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }
    if (r.includes("north east")) {
      return {
        nation: "England",
        dno: "Northern Powergrid (North East)",
        dnoReporting: "Phone: 105 (free). Online: northernpowergrid.com/power-cuts",
        gas: "0800 111 999 (Northern Gas Networks)",
        water: "Northumbrian Water, 0345 717 1100",
        floodAuthority: "Environment Agency Floodline",
        floodPhone: "0345 988 1188",
        bbcLocal: "BBC Radio Newcastle (95.4 FM / DAB) or BBC Radio Tees (95.0 FM / DAB)",
        bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
      };
    }

    return {
      nation: "United Kingdom",
      dno: "Local Distribution Network Operator",
      dnoReporting: "Phone: 105 (free). Online: powercut105.com",
      gas: "0800 111 999 (GB) / 0800 002 001 (NI)",
      water: "Check your water bill or Water UK directory",
      floodAuthority: "Environment Agency / SEPA / NRW Floodline",
      floodPhone: "0345 988 1188",
      bbcLocal: "Regional BBC Local Radio (92–105 FM)",
      bbcNational: BBC_NATIONAL_EMERGENCY_RADIO
    };
  }

  // Section 01: First 10 Minutes Triage
  const FIRST_10_MINUTES = [
    {
      title: "Emergency outside the home (Go in, stay in, tune in)",
      severity: "amber",
      steps: [
        "Go inside immediately and close all windows and doors.",
        "If utilities are still on: fill the bath (for flushing/washing), fill water carriers and drinking bottles, and charge all phones, power banks, and torches (PHONES FIRST).",
        "Tune in to local BBC FM radio or national news for official instructions. Check TV and radio on the hour if battery power is limited."
      ]
    },
    {
      title: "Emergency inside the home (Fire or smoke)",
      severity: "red",
      steps: [
        "Get out immediately (take your grab bag and important documents ONLY if safe and time allows), stay out, and call 999 from outside.",
        "Feel closed doors with the back of your hand before opening; if hot, do not open. Stay low beneath smoke and close doors behind you.",
        "If trapped: enter a room with a window, close the door, block gaps with wet towels, open the window, and call 999."
      ]
    },
    {
      title: "Power cut",
      severity: "amber",
      steps: [
        "If safe, check your fuse box trip switch first. Stay far away from any fallen power lines and report them on 105.",
        "Report the cut on 105 (free) or powercut105.com. Unplug computers, monitors, routers, TVs, smart hubs, and games consoles to protect against power surges.",
        "Leave one light on so you know when power returns, switch phones to Low Power Mode, keep fridge/freezer doors shut, and use torches rather than candles."
      ]
    },
    {
      title: "Flood or serious medical emergency",
      severity: "red",
      steps: [
        "Flood: Turn off electricity and gas ONLY if dry and safe. Move people, pets, medications, and grab bag upstairs. Never walk or drive through moving floodwater.",
        "Medical crisis: Check for danger first, call 999 or 112 on speaker, give your exact postcode from the cover, and start CPR immediately (100–120/min) if unresponsive and not breathing normally."
      ]
    }
  ];

  // Section 02: Strictly Verified First Aid Reference (NHS.uk & UK CMOs, retrieved 13 December 2026)
  const FIRST_AID_GUIDES = [
    {
      title: "CPR: unresponsive and not breathing normally",
      priority: "CRITICAL",
      bullets: [
        "Call 999 immediately and put the phone on speaker. Ask someone to fetch a defibrillator (AED) if available.",
        "Place the person flat on their back on a firm surface and kneel beside their chest.",
        "Place the heel of one hand in the centre of their chest, place your other hand on top and interlock fingers. Push firmly downwards 5–6 cm at a steady rate of 100–120 compressions per minute.",
        "If trained to give rescue breaths, give 30 compressions followed by 2 breaths. Hands-only CPR is recommended if you are untrained or unable to give rescue breaths.",
        "If an AED arrives, switch it on and follow its voice prompts immediately. Continue CPR until emergency services take over or the person shows signs of life."
      ]
    },
    {
      title: "Recovery position (unresponsive, breathing normally)",
      priority: "HIGH",
      bullets: [
        "Use only if the person is unresponsive, breathing normally, and has no suspected spinal injury.",
        "Kneel beside them. Place the arm nearest you at a right angle to their body with the palm facing upwards.",
        "Bring their far arm across their chest and hold the back of their hand against their near cheek.",
        "Bend their far knee up, pull gently on the bent knee to roll them onto their side, tilt their head slightly back to keep the airway open, and monitor breathing until help arrives."
      ]
    },
    {
      title: "Choking (adults and children over 1 year)",
      priority: "CRITICAL",
      bullets: [
        "If the airway is only partially blocked, encourage them to keep coughing to clear the obstruction.",
        "If they cannot breathe, speak, or cough effectively: lean them forward and give up to 5 sharp back blows between the shoulder blades using the heel of your hand.",
        "If back blows do not clear it, give up to 5 abdominal thrusts: stand behind them, put arms around their upper abdomen, place a clenched fist just above their belly button (below the breastbone), grasp it with your other hand, and pull sharply inwards and upwards.",
        "Call 999 if the blockage does not clear. Keep repeating 5 back blows and 5 abdominal thrusts until help arrives. If they become unresponsive, start CPR immediately."
      ]
    },
    {
      title: "Severe bleeding",
      priority: "CRITICAL",
      bullets: [
        "Apply firm, direct pressure straight onto the wound using a sterile dressing or clean, non-fluffy cloth.",
        "Call 999 immediately (use speakerphone so your hands remain free to keep pressure on the wound).",
        "If an object is stuck in the wound, do NOT pull it out; apply firm pressure on either side of the object instead.",
        "Help the person lie down (on a blanket or rug if available) and raise and support their legs above heart level if possible. Secure the dressing with a bandage without cutting off circulation."
      ]
    },
    {
      title: "Burns and scalds",
      priority: "HIGH",
      bullets: [
        "Cool the burn or scald under cool or lukewarm running water for 20 minutes as soon as possible. Never use ice, iced water, creams, butter, or toothpaste.",
        "Remove clothing or jewellery near the burn, but do NOT remove anything stuck to the burnt skin.",
        "Cover loosely with a layer of clean cling film (laid flat, not wrapped tightly) or use a clean plastic bag for a hand burn.",
        "Call 999 or go to A&E immediately for large or deep burns, chemical/acid or electrical burns, white or charred skin, or burns on the face, neck, hands, feet, genitals, or bottom."
      ]
    },
    {
      title: "Sepsis warning signs (call 999 immediately)",
      priority: "CRITICAL",
      bullets: [
        "Acting confused, slurred speech, or not making sense; blue, grey, pale, or blotchy skin, lips, or tongue (check palms and soles on brown or black skin).",
        "A rash that does not fade when a clear glass is rolled over it; difficulty breathing, breathlessness, or breathing very fast.",
        "In babies or young children: very lethargic or difficult to wake, weak high-pitched cry, cold to touch, or refusing feeds."
      ]
    },
    {
      title: "Anaphylaxis and oral rehydration",
      priority: "HIGH",
      bullets: [
        "Anaphylaxis (swelling of throat/tongue, difficulty breathing, dizziness, collapse): Use an adrenaline auto-injector (e.g. EpiPen/Jext) immediately into the outer thigh and call 999. Lie flat with legs raised (or sit up if struggling to breathe). Give a second injection after 5 minutes if symptoms do not improve.",
        "Diarrhoea / dehydration (UK CMO GOV.UK formula): Use oral rehydration sachets if available, or mix 6 level teaspoons of sugar + 1 level teaspoon of salt + 1 heaped teaspoon of bicarbonate of soda into 1 litre of safe fluid (about 4 cups)."
      ]
    }
  ];

  // Section 05: Specific UK Emergency Procedures
  const UK_PROCEDURES = [
    {
      title: "Extended & rolling power outages (and after a power cut)",
      bullets: [
        "Tune a battery/wind-up radio on the hour to BBC Radio 2 (88–91 FM), BBC Radio 4 (92–95 FM / 198 kHz LW), or your BBC Local Radio FM frequency and listen for updates using your rota block code.",
        "During rolling power outages, recharge devices in strict priority order whenever power returns: 1. Phones, 2. Power banks, 3. Radio, 4. Lanterns and torches, 5. Remaining devices.",
        "Keep computers, monitors, routers, TVs, smart hubs, and games consoles unplugged until supply stabilises. Report any fallen wires immediately on 105.",
        "After a power cut: After 4 hours without power, discard chilled ready-to-eat food (especially for vulnerable or higher-risk household members) and never eat anything that looks or smells off.",
        "Ofgem compensation: If power is off for 12+ continuous hours in normal weather (<5,000 homes), or 24–48+ hours in severe storms, your local DNO may owe automatic compensation (claimable within 3 months). Register vulnerable people on BOTH energy (105) and water Priority Services Registers."
      ]
    },
    {
      title: "Mains water loss or boil-water notice",
      bullets: [
        "If pressure drops, immediately fill clean jugs, pots, and a clean bathtub (for washing/flushing).",
        "During a Boil Water Notice, bring tap water to a rolling boil for 1 minute before drinking, cooking, brushing teeth, or making baby formula.",
        "Prioritise stored bottled water (at least 2–3 litres per person per day for drinking and essential hygiene)."
      ]
    },
    {
      title: "Severe storm, high winds, and flooding",
      bullets: [
        "Stay indoors away from windows during Red/Amber Met Office wind warnings; avoid wooded areas and coastal promenades.",
        "Secure bins, trampolines, and garden furniture before winds peak.",
        "If flooding threatens: move vehicles to higher ground early, place flood barriers at doors/airbricks, turn off mains utilities before water enters, and check on elderly or vulnerable neighbours."
      ]
    },
    {
      title: "Chemical spill, industrial fire, or smoke plume",
      bullets: [
        "Follow UK official advice: GO IN, STAY IN, TUNE IN.",
        "Close all windows, external doors, trickle vents, and chimney dampers. Switch off extractor fans and air conditioning.",
        "Check the prevailing wind direction in Section 04 relative to the incident site; if told to evacuate, travel crosswind (perpendicular to the plume), not downwind.",
        "If exposed to chemical spray/dust: remove outer clothing carefully, blot (do not rub) skin, and rinse with copious clean water."
      ]
    },
    {
      title: "Radiation / nuclear incident",
      bullets: [
        "Go inside the nearest solid brick or concrete building immediately; move to an interior room away from windows and roofs.",
        "Close all windows, doors, and ventilation; shower with soap and lukewarm water (NO hair conditioner, which binds radioactive particles) and bag outer clothes.",
        "Do NOT take potassium iodide (stable iodine) tablets unless explicitly instructed by UK Health Security Agency or emergency services.",
        "Only consume sealed packaged food and bottled water until official clearance is given."
      ]
    }
  ];

  // Section 06: Water, Food & Sanitation
  const WATER_FOOD_GUIDE = {
    purificationSteps: [
      {
        step: "Step 1: Clarify (remove silt and debris)",
        detail: "Let muddy water settle in a bucket for 1–2 hours, then pour the clearer top water through a clean cloth, coffee filter, or improvised gravel/sand/charcoal bottle filter. Filtering alone does NOT kill viruses or bacteria."
      },
      {
        step: "Step 2: Disinfect (kill germs)",
        detail: "Best method: Rolling boil for 1 full minute (cool in a clean covered vessel). Alternatives if no fuel: In-date water purification tablets (follow packet wait time) or unscented household bleach (4–6% sodium hypochlorite, no thickeners/fragrance): approximately 1/4 teaspoon per 10 litres (1 bucket) per UK CMO guidance, stir, wait 15–30 minutes."
      },
      {
        step: "Rainwater and emergency home water",
        detail: "Collect rainwater using a clean tarpaulin weighted in the centre over a clean bucket (always filter and boil/disinfect before drinking). Never use floodwater for drinking."
      }
    ],
    sanitationNotes: [
      "During a mains power and sewage outage, do NOT flush the toilet if sewage pumping stations are offline. Collect solid waste in double-lined plastic bags, seal tightly, and place in an outside bin.",
      "Set up a shared bowl of soapy/disinfectant handwashing water (everyone in the household can reuse this soapy bowl while water is scarce; keep a separate bowl if anyone has diarrhoea).",
      "Washing with soap and water kills germs more effectively than hand sanitiser; use alcohol gel (60%+) if soap and water are unavailable."
    ]
  };

  // Section 07: Warmth, Light & Radio
  const WARMTH_RADIO_GUIDE = [
    {
      title: "Keeping warm without heating",
      bullets: [
        "Pick one small, south-facing or interior room as your household 'warm room'. Close doors to unused rooms and tuck towels along door bottoms.",
        "Dress in several thin layers (base layer, fleece/wool mid-layer, windproof outer, warm hat, and thick socks). Keep feet raised off cold floors and move/stretch every hour.",
        "CRITICAL: Never use disposable BBQs, camping stoves, charcoal grills, or petrol/diesel generators indoors, in conservatories, or in garages. Carbon monoxide is odourless and fatal within minutes.",
        "Place generators outdoors at least 6 metres (20 feet) away with the exhaust pointing away from windows and doors."
      ]
    },
    {
      title: "Safe lighting and power conservation",
      bullets: [
        "Use LED head torches and battery lanterns rather than candles (candles are a major cause of house fires during blackouts).",
        "Strap an LED head torch facing inwards around a clear 2-litre water bottle to turn a spotlight into a bright room lantern.",
        "Keep power banks charged and switch phones to Aeroplane Mode when not actively making calls or checking alerts."
      ]
    },
    {
      title: "Emergency broadcasts and UK Emergency Alerts",
      bullets: [
        "Keep a battery-powered or wind-up FM/AM radio with spare AA/AAA batteries.",
        "In a national power outage, official UK CMO health broadcasts are transmitted on BBC Radio 2 (88–91 FM) and BBC Radio 4 (92–95 FM / 198 kHz LW).",
        "Keep 'Emergency Alerts' enabled in your smartphone settings for UK Government siren warnings."
      ]
    }
  ];

  // Section 08: Official UK Chief Medical Officers National Power Outage Radio Scripts (GOV.UK, OGL v3.0)
  const UK_CMO_SCRIPTS = {
    sourceUrl: "https://www.gov.uk/government/publications/public-health-advice-from-uk-cmos-during-a-national-power-outage",
    attribution: "Developed by the 4 UK Chief Medical Officers (England, Scotland, Wales, Northern Ireland) with UKHSA. Published on GOV.UK under the Open Government Licence v3.0. In a national blackout, these messages are broadcast on power-resilient BBC Radio 2 (88–91 FM) and BBC Radio 4 (92–95 FM / 198 kHz LW).",
    scripts: [
      {
        title: "Water and sanitation (Day 1 & Day 2+)",
        opening: "A public health message from the UK Chief Medical Officers - please listen carefully.",
        points: [
          "Fluid target: Drink at least 2 litres of fluid per day (around 8 cups) for adults and older children, and at least 1 litre (around 4 cups) for non-breastfed children under 2 (formula counts; continue breastfeeding as usual). Prioritise babies, children, pregnant/breastfeeding women, and older adults.",
          "Safe fluids (Day 1): Cold tap water while still flowing normally, bottled water, soft/fizzy drinks, and juice from tinned fruit. Do not drink milk or fresh juice that smells off. Low-alcohol drinks (<1.2% ABV) are not dehydrating if water runs out.",
          "Alternative water sources (Day 2+): Hot tap water, rainwater, water butts, reservoirs, freshwater lakes, and free-flowing streams (river water only as a last resort; NEVER floodwater). Check for oily film (discard if present), filter through a coffee filter, pillowcase, or bedsheet until clear, then boil or use in-date purification tablets.",
          "Household bleach disinfection (if unable to boil or use tablets): Add approximately 1/4 teaspoon of unscented household bleach per 10 litres of clear filtered water (one bucket) and leave to stand for 15 minutes. It should have a faint chlorine smell (if very strong, leave uncovered 2 hours). Store in a cool, dark place.",
          "Handwashing & toilets: Fill one large bowl with water and soap/disinfectant for shared household handwashing throughout the outage (use a separate bowl if anyone has diarrhoea). Do NOT flush toilets while sewage systems are offline; collect solid waste in sealed plastic bags and place in an outside bin.",
          "DIY rehydration for diarrhoea: Mix 6 level teaspoons sugar + 1 level teaspoon salt + 1 heaped teaspoon bicarbonate of soda into 1 litre of safe fluid (around 4 cups)."
        ]
      },
      {
        title: "Food and nutrition (Day 1 & Day 2+)",
        opening: "Most people will have no serious negative effects from eating less food than normal for a few days. The most important thing is to make sure the food you do eat is safe.",
        points: [
          "Higher-risk groups (babies, young children, pregnant/breastfeeding women, older people, weakened immune systems): Do NOT eat chilled ready-to-eat foods (pre-packed sandwiches, salads, pre-cooked meals, leftovers) more than 4 hours after losing power, even if kept in the fridge.",
          "Priority order: (1) Eat chilled and defrosted frozen foods first (closed fridge stays cold ~4h; full freezer ~48h, half-full ~24h). (2) Eat room-temperature fresh foods next (bread, whole fruit/veg, eggs). (3) Save long-life cupboard foods for last (safe past best-before dates).",
          "Typical shelf life without refrigeration (if looking and smelling normal): Pre-cut fresh fruit/veg 3–4 days; whole fruit, veg, hard cheeses, pasteurised milk, yoghurt, butter, and opened tins/long-life milk up to 7 days (peel fruit if unable to wash). Uncooked safe items lasting >7 days: tinned veg/fish/beans, oats, pre-cooked grain/rice pouches.",
          "Cold-weather storage & outdoor cooking: In cold weather, store food outdoors in clean, dry, sealed plastic/metal containers out of direct sunlight and away from animals. Cook ONLY outdoors on camping stoves or BBQs—NEVER indoors (fatal carbon monoxide). Throw rotting food away immediately in an outside bin."
        ]
      },
      {
        title: "Extreme cold weather (-2°C or below)",
        opening: "Stay inside as much as possible. Only leave your home if you have to.",
        points: [
          "Retain heat: Wear several thin layers, keep feet raised off cold floors, move and stretch at least every hour, gather everyone in one room, block door draughts with towels, and cover windows with curtains or blankets after dark.",
          "Hypothermia warning signs: Shivering, cold/dry skin, blue or grey skin/lips (check palms and soles on black or brown skin), slurred speech, slow breathing, tiredness/confusion. In babies: cold to touch, floppy, unusually quiet/sleepy, refusing feeds.",
          "Hypothermia action: Move indoors/sheltered quickly, remove wet clothes, wrap in dry blanket/sleeping bag covering the head, give sugary food and a warm non-alcoholic drink if awake, keep them awake by talking, and seek medical help if possible.",
          "Lethal carbon monoxide rule: NEVER use camping stoves, BBQs, or petrol/diesel generators indoors. Place generators outdoors at least 6 metres (20 feet) away with exhaust facing away from windows/doors. Ventilate indoor-approved gas heaters/wood burners and NEVER burn furniture, pallets, fence panels, rubbish, or petrol."
        ]
      },
      {
        title: "Extreme hot weather (38°C or higher) & flooding",
        opening: "Babies, young children, pregnant women, older people, and people who need care are at particular risk from extreme heat.",
        points: [
          "Keep cool & hydrated: Drink at least 2 litres (8 cups) daily. Close sun-facing windows, curtains, and blinds during the day; open windows only when outside air is cooler (e.g. at night). Sit and sleep in the coolest part of the home and go outside only at cooler times.",
          "Heat exhaustion vs. heatstroke: Exhaustion causes tiredness, faintness, headache, cramps, nausea, heavy sweating, intense thirst. Heatstroke causes confusion, clumsiness, fast pulse/breathing, hot skin, seizures.",
          "Cooling action: Move into shade/indoors, remove extra clothing, give fluids to drink, and spray/sponge with cool water (do NOT waste purified drinking water for sponging). They should improve within 30 minutes; if not, seek medical help.",
          "Flooding addendum: If you come into contact with floodwater or sewage, wash your hands immediately with prepared handwashing water. Never use floodwater for drinking. Check on neighbours, friends, and family who may be struggling."
        ]
      }
    ]
  };

  // Section 10: Month-by-Month UK Kit Check Calendar
  const MONTHLY_CALENDAR = [
    { month: "Jan", task: "Check winter car kit (blanket, scraper, shovel, hi-vis) and test torches." },
    { month: "Feb", task: "Inspect roof/gutters after winter storms; check flood barrier readiness." },
    { month: "Mar", task: "Test smoke and carbon monoxide alarms when clocks spring forward." },
    { month: "Apr", task: "Check first aid kit expiry dates; restock plasters, painkillers, and antiseptics." },
    { month: "May", task: "6-month kit rotation (Red Cross): rotate stored water, tinned food, and medications." },
    { month: "Jun", task: "Prepare for heatwaves: check fans, sun protection, and oral rehydration sachets." },
    { month: "Jul", task: "Verify power banks are charged and test wind-up/battery FM radio reception." },
    { month: "Aug", task: "Review loved-one phone numbers, addresses, neighbour contacts, and meeting points." },
    { month: "Sep", task: "Check boiler service, radiator bleed key, and confirm water stopcock turns freely." },
    { month: "Oct", task: "Test smoke and CO alarms when clocks go back; check spare batteries." },
    { month: "Nov", task: "6-month kit rotation; check energy AND water Priority Services Registers (via 105)." },
    { month: "Dec", task: "Regenerate and print a fresh edition of this handbook for the coming year." }
  ];

  // Section 11: Preparedness Checklists (Enriched with British Red Cross 72-Hour Guide)
  const CHECKLISTS = [
    {
      title: "Home essentials (72-hour baseline — British Red Cross & UK Gov)",
      items: [
        "Bottled drinking water (3 litres per person per day = 9L per person for 3 days, plus extra for pets)",
        "Long-life ready-to-eat food (tinned meat/fish/veg/beans, oats, nuts, energy bars, manual tin opener)",
        "Paper plates and disposable cutlery (conserves washing-up water during a mains water outage)",
        "Battery or wind-up FM radio (for BBC Radio 2 88–91 FM / Radio 4 92–95 FM / local BBC FM) + spare batteries",
        "LED torches / head torches + spare batteries (avoid relying on candles)",
        "Charged portable power banks + charging cables + paper list of vital phone numbers",
        "Small cash reserve in £5/£10 notes and coins (for card-reader and ATM outages)",
        "Heavy-duty bin bags, wet wipes, toilet roll, period products, dental hygiene items, and alcohol hand gel",
        "Warm blankets, sleeping bags, foil blankets, and spare thermal layers",
        "Prescription medications (7-day buffer if possible), spare glasses, hearing aid batteries, baby/pet supplies, and children's small games"
      ]
    },
    {
      title: "First aid kit",
      items: [
        "Sterile wound dressings (medium and large) + trauma bandage",
        "Assorted waterproof plasters, sterile gauze pads, and microporous tape",
        "Triangular bandages, crepe bandage, and nitrile disposable gloves",
        "Alcohol-free antiseptic wipes and saline eyewash pods",
        "Blunt-ended shears/scissors and fine-point tweezers",
        "Paracetamol, ibuprofen, antihistamines, and oral rehydration salts",
        "Foil thermal emergency blanket and cling film (for burns)",
        "Instant cold pack and permanent marker (to note tourniquet or medication times)"
      ]
    },
    {
      title: "72-hour grab bag (evacuation)",
      items: [
        "Printed copy of this Emergency Book + waterproof pouch with copies of ID, insurance, and prescriptions",
        "Water bottle (1–2L) + in-date water purification tablets",
        "High-calorie no-cook snacks (flapjacks, nuts, dried fruit)",
        "Waterproof jacket, warm fleece, hat, gloves, and sturdy walking footwear",
        "Head torch, whistle, compact first aid kit, and foil bivvy bag/blanket",
        "Charged power bank, phone cable, spare house/car keys, and small cash",
        "Essential personal medications, spare glasses, and comfort items for children/pets"
      ]
    },
    {
      title: "Vehicle emergency kit",
      items: [
        "Hi-visibility vests (one per occupant) and warning triangle",
        "Warm blanket / sleeping bag, hat, and gloves per passenger",
        "Bottled water and long-life snacks",
        "LED torch, ice scraper, de-icer, and compact folding shovel (winter)",
        "In-car USB charger, jump leads, and tyre inflator / spare wheel check",
        "Paper UK road atlas (works with zero mobile signal)"
      ]
    }
  ];

  const RED_CROSS_PLAN_TIPS = [
    "Build gradually: start with items you already own at home and add 1–2 extra items during your regular weekly shop.",
    "Store together: keep your 72-hour kit in one known, easy-to-reach place (such as a hallway cupboard) so everyone knows where it is.",
    "Check on neighbours: agree in advance to check on elderly or vulnerable neighbours during storms, floods, or power cuts.",
    "Register for Priority Services: sign up vulnerable household members with BOTH your energy (105) AND water suppliers.",
    "Rotate every 6 months: check expiry dates on stored water, tinned food, batteries, and medications twice a year."
  ];

  window.HEB.DATA = {
    SECTIONS,
    DATA_SOURCES,
    ONR_NUCLEAR_SITES,
    NESO_REGION_TO_DNO,
    UK_UTILITY_CODES,
    UK_NATIONAL_NUMBERS,
    UK_FLOOD_PORTALS,
    BBC_NATIONAL_EMERGENCY_RADIO,
    lookupRegionalServices,
    FIRST_10_MINUTES,
    FIRST_AID_METADATA,
    FIRST_AID_GUIDES,
    UK_PROCEDURES,
    WATER_FOOD_GUIDE,
    WARMTH_RADIO_GUIDE,
    UK_CMO_SCRIPTS,
    MONTHLY_CALENDAR,
    CHECKLISTS,
    RED_CROSS_PLAN_TIPS
  };
})();
