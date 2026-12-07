// Shows each price in the visitor's own currency, under the dollar price.
// Checkout still charges in US dollars, so the local figure is marked "about".
// The visitor's country comes from our own Cloudflare worker; the exchange rates
// are a static file on this site, so no third party sees the visit.
(() => {
  const prices = [...document.querySelectorAll(".plan .price, .supporter .big")];
  if (!prices.length) return;

  // Country (ISO 3166) to currency (ISO 4217), for every country not using the dollar.
  const EUR = "AD AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MC ME MT NL PT SI SK SM VA XK";
  const XOF = "BJ BF CI GW ML NE SN TG", XAF = "CM CF TD CG GQ GA", XCD = "AG DM GD KN LC VC AI MS";
  const CURRENCY = {
    GB: "GBP", CH: "CHF", LI: "CHF", NO: "NOK", SE: "SEK", DK: "DKK", IS: "ISK", PL: "PLN", CZ: "CZK",
    HU: "HUF", RO: "RON", BG: "BGN", RS: "RSD", BA: "BAM", MK: "MKD", AL: "ALL", MD: "MDL", UA: "UAH",
    BY: "BYN", RU: "RUB", TR: "TRY", GE: "GEL", AM: "AMD", AZ: "AZN", KZ: "KZT", UZ: "UZS", KG: "KGS",
    CA: "CAD", MX: "MXN", BR: "BRL", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN", UY: "UYU", PY: "PYG",
    BO: "BOB", VE: "VES", CR: "CRC", GT: "GTQ", HN: "HNL", NI: "NIO", DO: "DOP", JM: "JMD", TT: "TTD",
    BS: "BSD", BB: "BBD", BZ: "BZD", HT: "HTG", AW: "AWG", CW: "ANG", GY: "GYD", SR: "SRD", BM: "BMD", KY: "KYD",
    AU: "AUD", NZ: "NZD", FJ: "FJD", PG: "PGK", JP: "JPY", CN: "CNY", HK: "HKD", MO: "MOP", TW: "TWD",
    KR: "KRW", IN: "INR", PK: "PKR", BD: "BDT", LK: "LKR", NP: "NPR", MV: "MVR", ID: "IDR", MY: "MYR",
    SG: "SGD", TH: "THB", VN: "VND", PH: "PHP", KH: "KHR", LA: "LAK", MM: "MMK", MN: "MNT", BN: "BND",
    AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD", BH: "BHD", OM: "OMR", JO: "JOD", IL: "ILS", LB: "LBP",
    IQ: "IQD", IR: "IRR", EG: "EGP", MA: "MAD", DZ: "DZD", TN: "TND", LY: "LYD", NG: "NGN", GH: "GHS",
    KE: "KES", UG: "UGX", TZ: "TZS", RW: "RWF", ET: "ETB", ZA: "ZAR", NA: "NAD", BW: "BWP", ZM: "ZMW",
    MW: "MWK", MZ: "MZN", AO: "AOA", MU: "MUR", MG: "MGA", SC: "SCR", GM: "GMD", SL: "SLE", CD: "CDF",
  };
  for (const [codes, cur] of [[EUR, "EUR"], [XOF, "XOF"], [XAF, "XAF"], [XCD, "XCD"]]) {
    for (const c of codes.split(" ")) CURRENCY[c] = cur;
  }

  const country = async () => {
    const saved = sessionStorage.getItem("elsewhere-country");
    if (saved) return saved;
    const res = await fetch("https://elsewhere-api.elsewheres.workers.dev/cdn-cgi/trace");
    const loc = ((await res.text()).match(/^loc=([A-Z]{2})$/m) || [])[1] || "";
    sessionStorage.setItem("elsewhere-country", loc);
    return loc;
  };

  (async () => {
    const currency = CURRENCY[await country()];
    if (!currency) return;
    const rate = (await (await fetch("/rates.json")).json()).rates[currency];
    if (!rate) return;
    const lang = navigator.language || "en";
    for (const el of prices) {
      const usd = parseFloat((el.textContent.match(/\$([\d.]+)/) || [])[1]);
      if (!usd) continue;
      const amount = usd * rate;
      const digits = amount >= 100 ? 0 : 2;
      const format = (l) => new Intl.NumberFormat(l, { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount);
      // A bare "$" would read as US dollars: English formatting writes CA$, A$, MX$ instead.
      let text = format(lang);
      if (/(^|[^A-Z])\$/.test(text)) text = format("en");
      const note = document.createElement("p");
      note.className = "local-price";
      note.textContent = "about " + text;
      note.title = "Charged in US dollars; your bank converts it.";
      el.after(note);
    }
  })().catch(() => {});
})();
