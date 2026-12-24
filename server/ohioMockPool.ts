import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import {
  canSnapshotMockSteps,
  selectMappedMockQuestions,
} from "./mockExamSession";

type Candidate = {
  id: number;
  module: string;
  question: string;
  correctIndex: number;
  options: readonly string[];
  isCalc?: boolean;
  difficulty?: string | null;
  explanation?: string | null;
  steps?: unknown;
};

// Echelon practice allocations for the complete draw, before the server hides
// ten positions in each numbered class. These are Ohio EPA program labels.
// Class IV and voluntary C2EP designations are outside this selector.
type Plan = {
  grades: string[];
  counts: Record<string, number[]>;
};
const plans = new Map<string, Plan>([
  [
    "oh-water-treatment",
    {
      grades: ["OH-A", "OH-I", "OH-II", "OH-III"],
      counts: {
        "Source water and water quality": [7, 14, 10, 8],
        "Coagulation, flocculation and sedimentation": [0, 14, 18, 14],
        Filtration: [0, 16, 18, 15],
        "Disinfection and CT": [10, 15, 15, 18],
        "Corrosion control, fluoridation and softening": [0, 8, 10, 11],
        "Iron, manganese and specialized treatment": [4, 7, 7, 9],
        "Chemical feed and process control": [7, 11, 12, 13],
        "Monitoring, regulations and reporting": [8, 8, 8, 10],
        Laboratory: [7, 7, 6, 7],
        Safety: [7, 10, 6, 5],
      },
    },
  ],
  [
    "oh-water-distribution",
    {
      grades: ["OH-I", "OH-II"],
      counts: {
        "Distribution system components": [14, 9],
        "Mains, pipe and installation": [16, 11],
        "Valves and hydrants": [13, 9],
        Storage: [12, 15],
        "Pumps and pressure": [12, 18],
        "Disinfection and water quality in distribution": [11, 15],
        "Cross-connection control": [10, 13],
        "Sampling, corrosion and regulations": [11, 12],
        Safety: [11, 8],
      },
    },
  ],
  [
    "oh-wastewater-treatment",
    {
      grades: ["OH-A", "OH-I", "OH-II", "OH-III"],
      counts: {
        "Preliminary and primary treatment": [6, 15, 11, 8],
        "Activated sludge": [7, 17, 22, 22],
        "Fixed-film: trickling filters and RBCs": [4, 10, 11, 8],
        "Lagoons and ponds": [8, 11, 7, 5],
        "Disinfection and dechlorination": [6, 12, 12, 13],
        "Nutrient removal": [0, 5, 8, 12],
        "Solids thickening, digestion and dewatering": [0, 9, 13, 16],
        "Monitoring, process control and NPDES": [7, 10, 9, 11],
        Laboratory: [6, 10, 9, 9],
        Safety: [6, 11, 8, 6],
      },
    },
  ],
  [
    "oh-wastewater-collection",
    {
      grades: ["OH-I", "OH-II"],
      counts: {
        "Collection system components and pipe materials": [13, 8],
        "Gravity sewers, slope and flow": [14, 11],
        "Manholes and appurtenances": [10, 6],
        "Lift stations and pumps": [12, 19],
        "Force mains": [7, 11],
        "Cleaning and maintenance": [12, 9],
        "Inspection, CCTV and condition assessment": [10, 12],
        "Infiltration and inflow": [9, 13],
        "Odor, corrosion and hydrogen sulfide control": [9, 10],
        "Safety and confined space": [14, 11],
      },
    },
  ],
]);

// Class A uses hand-selected small-system items only. Pin the same issued
// fields as the other state mock selectors. Never use the row number alone.
const classA = new Map<string, Record<number, string>>([
  [
    "oh-water-treatment",
    {
      22: "bc473c7f51edb4f1e9e72673a579461b7de6534d458b95ddcb50998557882f7b",
      23: "b4c01ab8945536333de6ba45e77e2f2367410cdcda9fcd3f8ecae08c918e0d17",
      24: "947771c5a285db99a99fbef9d4d820bf25149d6634b9d9c917435db1b694ca10",
      25: "8c3324b0a28c33eab32b07c52ab9d3d417c76111a1d0f9921f6f792f1682ddcb",
      27: "d25b3c8e3d1e03343717b0759282d78e7394778702d4b3958ba84254d8f90af7",
      28: "31911f83b2cc55239844860aa29d0ec93cac2f0516d5c99057df0f5055feced0",
      34: "a1a381cfd10f760feef2109fa27d4da56bd71cc7e31d13d6ee9095be428b7aa2",
      38: "049aaecd2911494bbd346d12b6fe198dafa035d765d1511aeca54b422d513e40",
      40: "6e69a9396bf3a462bb552f21e761d33ffa3ed146cfb739f7c003abf60bcc02f1",
      82: "47804dd270015a4d1087b9708eda03d5513331e188265cc6dfc9a28a247b92ff",
      83: "b43192772a2dfe3427205647f992e98827dbe6e4e457729922b0e01fd7a80a70",
      84: "6f66a1343a52bb9ccf1acbe83db2363c4f8bccd6cb3effc9487f4a3a182e87a8",
      85: "1d87e5e29379849d800716d321b5a3c8214a9e342b1fcf6a882de2633e3ac3d7",
      87: "8cfe64625212badbae8a5b370547dec3031f7100e1f78e23bba68deaf459fc73",
      88: "a938a73916c554cb8d668c5f87880e8730275575b416214c30b57c41cbf46bd7",
      89: "be7fbb8a57a63b27cd636658d824bd487ad4280b9ce891d610cc21bb9533188d",
      90: "cb950761dbe83f2b7d20f509f4a16650e516f9b0a959ea084f87ce75f40a91f7",
      91: "1bdc61fbda064b6fad98f6b10353d1c279dbe569a77bed80f0b8ae33b512283b",
      99: "06d24c3b18bfe2da97ca4e1f5c99b71781d5de35c40aece431ebb977ca735ded",
      214: "e91687c8de9f390d8aa0faf6a6e4da1d6a547a526cdf8e532f3dbf6caf2aa3f1",
      215: "2a16e311ab526ae51d18996701315b94a613f7b446dcdc418da67f03119fb9e5",
      217: "bfbfffc38b5487e7eb3507e15d4a24ce46db623a8bfe693e9068a5539665185b",
      120: "aeaaade210aed4a6c7ac5f357976e26a430ef3c379fdc10d461cbd82125db89d",
      121: "9edba76f1859bab2d9a7267738a5694029b21c51072eb9f7ddfc893317eb30cc",
      122: "8603ba5e9332750e00714ec453db747aa93979a72b10f50d3775daa5a41ebb9b",
      124: "0937c43da3a71a76733ac4ec531ae7fc7e2cfdb575328e2074c58035dd2522d4",
      127: "8ac12fea98141dc63de1907865417391b552ee456e30b574a4ac99300b119c8e",
      128: "427c18e8412cf1ca8957acde640f24ef7410a157f2c71efe49c467c33b55e77f",
      136: "781eabd45faaa7cd571ee32e9f4712a4319bffdd05622dabc9f84742acf42ddc",
      139: "3713ea738698bb4afb1b4ecc4dc0724563d4a661fde73c373633f3ccc1d258f0",
      141: "f90fbf284ba7f431b6648dd848abe46f414ae7e51878956949fe682e29ae5b8b",
      146: "3866c480ca79e0b0ef4f51429ca0df0a77934da87376cd70477446c2cc776727",
      147: "17514f861488e23bc0aa567af5e134b8c631ddabc4bb3fd3d796cd25c5c3d450",
      149: "c5eaf4144ef951a749ab7b50937306676b629a0badee6b0f2934c3b1ce3342f2",
      240: "1bf0f49784d8d386e3e558f263153489e337270dd93eee5ac598405d81064966",
      241: "fdf131a356e4fb0f8a47f6368c94370f962e61a0d59f29aa871254c071c5a459",
      243: "a07529df3f0334d8c5f75782fdcae51685921a845c0fbe32c38fd8063df5e1f7",
      151: "a54eedd22e5d9b4ed128588c3b79857d9754b6470d5d1bb0c560a0a2fbd9d8b6",
      152: "df5562491a07a78177e79595b241a14d74e62f6e65fbaf35cd274d26bdb8eaa7",
      153: "6713933a3f9f14c49ba7c0a5e69c64dd076da01d1058c9d582fc4427d059f941",
      154: "e2976b6528be664e6c53875dfc1639df3972e3b81029736f9ab06885776c7121",
      155: "c5d1c31baa90b4473cf91d6a12223860308d6fa04a4a9502c79f3f23415ade7a",
      156: "e4ccc94a31427218ed015e48dc5335c361eb00c4d71101ff35be03625e1ceb9e",
      158: "10e6c03d4bfa723b99275fefe2b7d85114d057af3fcd1cd496cb7dee25b88306",
      159: "f49e2244e94c56eae6ad832427f6de1c915c53c7715732568bbf1537d82a6b56",
      160: "8665710d805b25dfbc450196ddfd10981adc39cbe4937722961774310e75d425",
      161: "4a11e1b93354f5a36333273c07270f9601eff40e45b82de7d61ee1a9f73754c1",
      163: "075b355e099aa17a5837ecb9cfff8bc0aeb4c58fc602ec9c1d6493c156c8ac51",
      164: "626916f537c47d55c7b8ec4287aafeb5e91aa207a1795d8fbf7e03a270c61a46",
      168: "08b2a4e8f71ceaab662872ed0c485d9366a0db00a5e217d4c6e822ceda6a0fbc",
      169: "d3f7cd48b113256ff6642d1f001008c4d420e24ad1cbe31b4225aa403f3f5376",
      170: "fee32ead19ac35fbfd1d47fb118b0c0fd6e64b48ef598cc07c64b41d30b9e8a6",
      171: "d69e06556d4d05f2790a5c3779e445ecbe2ab78a30af9a090cbd62f974bb9947",
      172: "0eba59f992744c1be980ca595ece0e1fed47ab467a8aa6c9aab26574a1278fbe",
      173: "2a0a9b2f7757a66133f4617be766bac9a363931c75e0e8b797258af916dbf3b4",
      174: "14a163009af21d33743236b66833bd28cb7f607b93b0ed27b53382975f7da743",
      175: "cb0709151aba08497aeb5189263429e99f62282a352256f55c72b98fce908679",
      176: "a0580a39ac4d8dd2bcd7efff05d5b0920f91763f5b0acee84f571d4118ffda50",
      249: "fe561797c1f29d358da0e6fcc1126e42ee1b520354ebba184c408614233340f8",
      250: "bebb122231b5e17cf85a488075b36fd9fafba0d3bea463acc453fc44b9f4439a",
      178: "035665120d556ddbdfb1e3d21c762a345f4e7585b8b6b37d7f65698c47f22776",
      179: "4e4ca564094d9a68254dec489f2e5a06930357e164eb081c06fcdd0122a5f20e",
      180: "b38beb3f6c790725fdafa223cb823a1d2decbd6feb40458cfedc6d296e93cd0f",
      181: "b9a59570e905ff444716bf3b8ccaf4d078a22ec9de8c5b03aec521bdb2d4c1c3",
      182: "34b2cf6c0f50df6afd54022014329e1e077372ebd043872779b23db84156d896",
      183: "9a2125559f9429484cfe9a0225528b57f28b649cb549b98eb030480715de8a5e",
      184: "7ab9f5ac59663f60d6a8b4fee3bf766ec1a69970268c4059d7260c990476d69e",
      186: "fb38930c5805c484bdd231f726d57a3d8c85bc581f09704d909dcab8c573f7de",
      188: "9be210d35eb94a0564f8ecfa2fd2868a0598e4bb826a00436d41990690050632",
      189: "07667fe0d4c4663ae6730c82ca5be7fa35afbefdb9ebc8b8368466a2014d7d89",
    },
  ],
  [
    "oh-wastewater-treatment",
    {
      21: "cd2bccf5fec36e72d7ab5eb97af9963a028b8feaa6be807bbbc1dcc1ae1cd833",
      22: "a84ea592cfb264a5022b7ce1e5b4b30a65e07515ba3b4d74b7d82479653f1848",
      23: "bc12b645dd16ff785ee8a9070d168fd203f037aeacd7a5ff3e51942ba9d6835f",
      24: "dd7a990d226ff750109006887a46d1b31955b60c002662a4d5e9c74749282875",
      25: "e29a7c6d6d1f028c9617a78860479828d2d4ac5439fa4f152ac019e59d2410a2",
      26: "646a24736eb5b35e9e898e1def241e46b52cef57bf1664197e7d6b4428fbeb29",
      27: "d006d8b9f6d4f0c0d0fd663b8a7a2eec4d54a9748334bb441017b6248bc24135",
      31: "9173816be1e425dcdf3678b050c6e3ece619b5e94dc18cbba1e08aea6cebdd40",
      34: "6d2e4a782d27fe8d45646fb3dec9f4f066a3bbf2318d8a31833a19c464289020",
      193: "552dbee93b74919e8ae3174d386dcf786db5d1efbdaa7af8431cd23508ab0781",
      40: "f36bb910b6c05524459c7e18f1d12050fa69aac3e9abe1e030789bd6f2f57411",
      41: "2df8b191aaf0d20e6cedc6edc91aff4d7ce6342a6749a100c520635287a6b592",
      42: "f30ea789c5d08e17c7edbfc236d8679f0685a82a8dbbffbef0e2301195ed9c32",
      43: "89d28b70c7dd192e4d737460fa50a37216ad09133e69d3bf900e89bd0e18f57e",
      44: "932a992d1527d9ff91e05138c4a4c884441aab03dcba1cef856ac4b9920f2f7d",
      45: "8f6795a7b7e681c55b1a8e2fa0343c551fb74abf2646d5de436eef037046b248",
      47: "6febab7fbd2383a3088f6567f75896a161e3ee2610efeb1e825fe729796b5b2f",
      48: "cda7b7dd09c8a99ce06aebf4a015235449cf305301c1044f409a91b1090b0cba",
      50: "2a15cb96c912dbbb77a24fb5a517ee90d0000e971ea017ac2161459c6efae03e",
      51: "a89b13e92092a2ecd0f75c80ed2b561bd144c2fb484f966febd10cfbe15c9a94",
      57: "b7f2d424fe56f25714fb5c9d9ceb0a5f0731dc49b105eadc3f512cb1e249f986",
      65: "21836785b38dab8ba2d4b11f2acda150dcc4abce30a8fe054232e565f3bd15bf",
      66: "313269ddea01ca5a1542ee5a8e1554eedd065632873376b55b4f05df8cda7598",
      67: "9d7ec2c18eb593ffb120d4bd24e224725930490d1d48a5ffe2dd083aa0033e9a",
      68: "209df79549358d463b63af856173c1a34eb68db898cd03f931a72986007a24b8",
      69: "ff3100a9b793173db30d6082662136e8d05fa09df90faed3f70e8c704463b300",
      71: "129bae810b6636608b5be47f608516ae0afc39128b4f0b4f0ce5a3636e0444a6",
      74: "c1d6c6e7daea6cfc4e96ce1de587588c9d17dee85c8096bf2c2feb0bc40f598f",
      76: "f632100e26710356809f568fff4ef1aeb00e9af0678b75a6dc1461990a0dc97c",
      80: "e30e2484621a9024efe40346505552356e22a6d24a1bc146e4d5ae96d9e94f56",
      81: "a6a62f1d043398baff875c7b7c9b6e925ec3af0d51b359541ec31f4c32b37ef2",
      82: "9c06a0f8df47125875ac2ab268fef8935c6530b3a333efe6ff730d8b4d6f2403",
      83: "be2196eaa1c12c5cba9346d15beca09bc13b2ede5d3c2b0c7d5cbe78afca825b",
      84: "bd13aa15dfc954ebb6e0434743463773befc31c49b721ac7e963479410c4255a",
      85: "836838b3be0cc229a923836a0329d1346e8c1eaf057b7d6cdd46a58cb5dad048",
      86: "36dcf8b0ffd8a4b167a3e5364086d8c8930473df7519f3d8ef7f8b9b517f9ef5",
      87: "29f75c1938611b8da05ad2cd0fab57f5eeafc27de33ce4eddf2171f5df10c389",
      89: "eea50cdcc459dd436169374d33a457c3e070bb71b90cca1f3352ee1ad3d47e89",
      90: "a9bfe434dec6fb325d06cb1a066821c1955277163c030c9c52bc895757a52669",
      91: "c4e7ea17fa6304dfb8fa3ea05c2cdd4bff96bbea6e607b0a6c915ea25c3fcfcd",
      92: "d49070bfcfd73e00591fc30966a2630ac33702538b0cd5564aa3c774ed450ac8",
      217: "a7e307bb025e3d1cc288d2bd08b74c53432ec1d2d7264dd26c6b00027bc39d18",
      221: "a990db6766b833a56736ebd78d7a6c72bb694ed23a2550c37555530f93ecb2e2",
      93: "d89edd00cfba8ebadec0ad7a7c6a3b9fe270df08ed489f8130b9f6335368ae2c",
      94: "a4644ba8b8832ad59608d7983964e48b660263229a03acc9ef460392f85c88ec",
      95: "04895b7081014ad913db55355b7a219213175155ef617707494fa152929834f5",
      96: "7ccc812bf3d2aff3ab2a52914140766e388b6441019e350880c12128a61b4877",
      97: "db1114fb44674d9a643bc5b679591c3041d403c9230f0699005f0e35fb66aef2",
      100: "08eacffe6bfef48ff17b2e09ecd98605f63437ec1f9b916456285f339c7aaaed",
      102: "96e96228d23b98ea984bf3a333a76b5baddab2e58720a06d7e13456088af35f1",
      104: "371208de2abfc9f07de576d50d4dc3b65622f7a81aee50b445834abfce357608",
      107: "4b9ae179beeb86b85f1e464285f2f8555ed67beefce752420a63db976dc88247",
      228: "1a41a23999b9dd0f20b2a2d1112b6106b635d2327e56f71c42db40e5cb23d49d",
      142: "df0784149579e5cacffba28b70251823dcc0a3c6c514c2c97588adf1a5c56ba1",
      144: "20edf6650f43baf167822ca3331d5501523bd8f7e9089033b2716ddaadc49e7f",
      145: "8369e52bf2ae6b786b1bcf4ed588c74262ed402c72274b12e1a7a8608f306508",
      146: "ca4f33030a3773c5caa55116814db7cfb60b64631c894257cb401468a81b2aee",
      148: "19c74ce1b50b46cf4050a9f03d415920a66b45434745130196451440de13ca73",
      149: "31d53cfc32c3039ecc3341502aa87c1d2e53aa5649f4eb71c89a77af382c0f07",
      150: "e2fc6f223ddeed835b7cca519ca955d3ccd57efd0dcdc5b232babb16879376ba",
      152: "39fff6cfdac3c8726b61304f2b060844d552ca3f7a04a11597abefe33b3fcce5",
      153: "e9e65c64ae55cb76ae0e56dd7914a03cfb15b642b624e5e388a04b03312fb2f7",
      154: "bf858c676ce85a117fc0d9da624e3bd186a1acc4a6ad590cbb407abb84bda517",
      244: "ea4731fb58ac56fcaa5d8f7c1a9e8bf606ba40fea161cb9a36ac33e084ccc4fa",
      159: "8ef171125d44040ef481c705bb59bc8fb63f593bab433f605deae7130b0f35e3",
      160: "115d591b4473957bbc6a8566522fe38cd7446a434480692cc647bfbf71a90794",
      161: "bd174fd5d392337366dba89a4d3c667971d816e54bdf3b6713659d1a30d303ed",
      163: "a5179d108732703f2152b2e9d842004249322b3b4c7e0895e0c36db6c710b35b",
      164: "ab24fd7b87a29ae1d00aca062e6c3f0b9d67cc8ba84e95ce965c9a93646dd512",
      168: "3ea23dedde0a0dd85aeb58436132f78bfc73840d2154426aae9d45c17796f43c",
      169: "684040bf1441443cba6e978f0521f49b314380fdf1c1103fd7a1eb02ffd0465a",
      171: "7b50de1fc811cb53c7cc97c22f0307b1cb18a43c7556a80409923b4f80cbfc98",
      247: "af87abca1e3140f5bf59bf51262721288b9487ea61f2d399a2fffd8efa9cc907",
      174: "d74513059bb54766391bf36843b0d2cd1bfeb4ca57bde28526ea2553bfa33714",
      175: "895c0890b33e568e82c3ca57b8267402637dee97065275d4a2666256ca0736c3",
      176: "8eeda19924bad69a60f5e3b02a869eab40a3a34481131bb10653b3a06929cf5d",
      177: "b7a6545f21af77e41d92818a5432ed0bba6a8c7649a3f4cdb9584eb6e84a378f",
      179: "00c8c3f3cd9bd5b6087a42021a69d273e5c2979a1d5d1a8a37df91bef38f0195",
      181: "cb1b37f900ba93848ed5b5916b5312c7ab810ee6b10acb6e3181d1102f927346",
      183: "833f7509f8d8ae2187fdf9ae5203f5e505104ef4dcba4bbd78819f2819cb0dac",
      185: "5f31cc0d09c8c63f49413cfefc9bc3aa61faf582246dc7eea9cb62e0b21b50bd",
      187: "49af5179600f70c3a1c9f3521cd2f783cb77750fa327704ea8fd2511251755e5",
      188: "845a2b1291b04d1f219a9854bc69e4913d2f115ff42ea8c8d952226690626d2c",
    },
  ],
]);

function matchesSmallSystem(row: Candidate, expected: string | undefined) {
  if (!expected) return false;
  const hash = createHash("sha256")
    .update(
      JSON.stringify([
        row.id,
        row.module,
        row.question,
        row.options,
        row.correctIndex,
        row.isCalc === true,
      ]),
      "utf8"
    )
    .digest("hex");
  return hash === expected;
}

/** Draw from the authorized, visible bank supplied by the caller. Never pad
 * missing topics with certification trivia or borrow from another grade. */
export function selectOhioMock<T extends Candidate>(
  key: string,
  grade: string,
  pool: T[],
  random = Math.random
): T[] {
  const plan = plans.get(key);
  const column = plan?.grades.indexOf(grade) ?? -1;
  const small = grade === "OH-A";
  const versions = classA.get(key);
  if (!plan || column < 0 || (small && !versions)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Unsupported Ohio class for this course.",
    });
  }
  const targets = Object.fromEntries(
    Object.entries(plan.counts).map(([module, quotas]) => [
      module,
      quotas[column],
    ])
  );
  try {
    const prompts = new Set<string>();
    return selectMappedMockQuestions(
      pool,
      targets,
      small ? 50 : 110,
      row => {
        if (!Object.hasOwn(targets, row.module) || !targets[row.module])
          return null;
        // Distribution #172 asks about credential progression despite its
        // technical chapter. Leave it in ordinary course practice only.
        if (key === "oh-water-distribution" && row.id === 172) return null;
        if (small && !matchesSmallSystem(row, versions?.[row.id])) return null;
        if (
          !row.question.trim() ||
          row.options.length !== 4 ||
          !Number.isInteger(row.correctIndex) ||
          row.correctIndex < 0 ||
          row.correctIndex >= 4 ||
          row.options.some(option => !option.trim()) ||
          new Set(row.options.map(option => option.trim())).size !== 4 ||
          !canSnapshotMockSteps(row.steps)
        )
          return null;
        const prompt = row.question.trim().toLowerCase().replace(/\s+/g, " ");
        if (prompts.has(prompt)) return null;
        prompts.add(prompt);
        return row.module;
      },
      random
    );
  } catch (cause) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "A complete Ohio mock for this class is temporarily unavailable.",
      cause,
    });
  }
}
