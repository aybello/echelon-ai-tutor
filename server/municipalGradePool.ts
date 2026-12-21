import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { canSnapshotMockSteps, selectMappedMockQuestions } from "./mockExamSession";

type Candidate = {
  id: number;
  module: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  isCalc?: boolean;
  steps?: unknown;
};

// Echelon practice mix, not official topic weights. AI-assisted scope review
// of the dedicated FL and IN 250-question wastewater banks. questionNum and
// exact content identify the reviewed version, not regulatory approval.
// Do not silently include replacements, even within the same module.
function plan(areas: Record<string, { count: number; items: Record<number, string> }>) {
  const targets: Record<string, number> = {};
  const byId = new Map<number, { area: string; hash: string }>();
  for (const [area, { count, items }] of Object.entries(areas)) {
    targets[area] = count;
    for (const [id, hash] of Object.entries(items)) {
      if (byId.has(Number(id))) throw new Error("Duplicate municipal question mapping");
      byId.set(Number(id), { area, hash });
    }
  }
  return { targets, byId };
}

// FDEP wastewater D topics. The bank addresses package plant skills through
// component operations (air supply, settling, controls and disinfection).
const floridaD = plan({
  disinfection: {
    count: 9,
    items: {
      77: "7fdf4e1006e7d31137e74888983997fcf0bb3b271c4fba40ea1e2069f56aba98",
      78: "93c991971bdecae15df2a4fdf88a890a2d36d9aa5445beeaa9ddab1664260801",
      80: "a0294bf05d3fbc55386141c857ddef88714e826313df80b8e16a97e14d981933",
      81: "0e8b4f5968a340ecfe703715107646194d75d443e58b496488ff2e4f8f51cec4",
      82: "b4d3ac48ed5c8da4e26f33e350b22b27d5f22342621abe1dfce14ca580e218bd",
      83: "4e3a5ceaa6b9d50237c83d9bb26fe2554370b91574ac652a0ba2692b2aac57e7",
      84: "3ec01bd821e76a46ac7883c961ffdfa7a0ef899c99022c265376b6848da96fae",
      85: "9ab1373817b24a3c3acae49f34bbaad2b75cfaf440a9230e8b32ff0187cde307",
      87: "a8c8b5f9bfaf8968fee7833654fc066e78b91f69a98dcd45bdfa3b5c4f7287bf",
      88: "1002d0ab3018d7ce4e2049395b1759df53369bfed8a1cb265b7a6ebf7ab222af",
      149: "294aa371b41bd663184d434375ebb9158b66dd7f91262a554e76deb6d6313750",
    },
  },
  disinfectionMath: {
    count: 4,
    items: {
      222: "750118823b3145f8e1e1f5f431ff3d57f3086d1051600b7cea3f40e4a48e4840",
      223: "e24b1c50c7790b2f63b27df44245a39d95c76a0bae059baf6573392bbffa1760",
      224: "2d44297be5064a12537691bf6ae5ac6c6b2478a86ef55b11184925c4e4890c9f",
      225: "85abf04fe50b93ba74b6dac5d8c6544e7e304ef9af626bed341d4ddbf03ab59e",
      226: "302da248677c9c4bb202e43241083522f291b9ac53203f6c2bfd0f0180f843b2",
      227: "f84087b1001eae2bedf0c85746ea1c1d406b7749ebb2ee31bc222b0ad731ecb8",
    },
  },
  clarification: {
    count: 2,
    items: {
      30: "41dbcb931a5ee451fca57359b25f8a24db6a463f28b160e7002b4f1fc3339dbc",
      32: "73caffb4c73bbf6f94d103b5477e6634d67ee12587ec22e7be86bf280adf091f",
      34: "1439b578ebac7d3be62fa3cbce1527fbe64b252daf9f579b9aade0e1487f5abd",
      41: "373fd983977919af3f87bbd3c39c7f1218d618cbd8459b6c4b67a8ad8abf4bbc",
    },
  },
  aerationAndControl: {
    count: 5,
    items: {
      31: "ce2b1231b960c2d03ae003ea1ab0508afdb97912e89ed85f45be51453f1b551c",
      63: "f125d77d45df98b21f67e7ee9b60fca9d074303f06aa1ab31f487f0274dfbe17",
      66: "cc8ba47edbd8b6b0af54f563031c7a787bb0bb76099dcd3ecd41b63a26123367",
      75: "26526f43521922de705f71327ae527e8db9ab694511f2b7dd2a6734a08b63c01",
      139: "d3709189099a6cce7061ed085e4ac327be27692bc75db915aef6efdd8db84144",
      142: "ac33d6d8b8d9846e8a188d7202a742961d4c5374e7e30a86791f013a425b82f8",
    },
  },
  equipment: {
    count: 11,
    items: {
      15: "2dd24454a8a9a09f58972f5307acf1ebf68418bb2295181cd4152c46edde6e2f",
      16: "ca9313798afc0cb9cdcf41696c7ffcbe38169c30a5d7b4f9ce148850fcacd544",
      110: "0ffa0b3c860ab368a7b9e8c367cf7021f7545ecb92d21b6fb2c7f5cba7fc59a4",
      129: "30b79cefceb1304b9ecfeb266a18c9ed3bf0a9fa607548229e90d7cdb57d5862",
      136: "7748e18b6824a1fced47007a5e192544ef14626c844139732b47db8dd0e5a299",
      138: "791599f8ea1291533f2456adfb24e6852af884e86796ecae95b996e5ba239905",
      140: "6a6b82a9044e35f1e4cf01ef1d8c9f61677b95a7308538091171806b0f426c25",
      141: "ffc664a242e2db115dfc23cd8c651989837f673b25b703d47c8a4e5843a2693f",
      143: "467faf135c6eae12a20f99a07331d476c3775cb8e3e2afe9b09c7e02f26ad273",
      144: "35ecce9e0292a5c75dcf1c014ac448fb61c9c671e35a55830fbbe483115afeb8",
      145: "808af8407f978ab1ba370e50da2c947957d4d1defb8b4cb132b5c8b5c1cf5109",
      146: "930b750fdc60b6a02cc7f0d511a8a1a67e92e10cc372e937aff13e7659f6d3a2",
      147: "3170d6ad1287f28e1463c6c1cb56d2b6191a109769591744250a12c86666827c",
      148: "f5fae9b97156f54d52e3491f54dfa9b94f924c426ea35183b3f5f2b16c3ece1e",
      165: "1d50689b6ffc465222e7e8458706f8f6c8309729e5e0c7eef22b7893c665e357",
    },
  },
  regulationsAndRecords: {
    count: 9,
    items: {
      1: "8c9b6b38d2feefd2798f1ca9f7049ae4760af2785743e178a3469ad0cd7bf5e0",
      4: "82932f03cc523445723b7e1047571dffee0975aefbcad3113635fc93d7030a68",
      6: "43180e7ec460758d1e48a70553baf5e7f3cbc063f810a0a2365be73c17f31075",
      163: "2c1866b8a1238240b7233a4166b3a1f3d8d2876980875a3a8c4f5398d4b8065b",
      164: "1fad8216df2aaeeab96fdaea503b5b481b9312cb5e8a301e40263ab82d3aede4",
      166: "336574eb2ff9c48f1685cfa8237bbb1e9562e16d54c6a7b99951ff93109d9e2c",
      167: "8938757d710e43c63bf8edc067d8acef80d069a754c4e7a37402333bf6f6cbfb",
      168: "3e07a6b240e4c1cf7c48f57016b6b46c70786f8baafa7a6b448055cf55bdb3ef",
      169: "14d88cec6317d797e6ed02b1e06af866bc80475e2bca5b8647c9cb7ded366585",
      170: "1c825b3a45406d4988a8cd03b08c09ac1c55a2f51e2d45c22c4bace8c9b73aa4",
      171: "8bc5d7169ae91264190b9a875bab81fa1247dab13cb950462b73210a13312e30",
      172: "ba0e1651e31774de1f457ebfc368ee70438d6770ebc2f8f59a8d2ccb2456afda",
    },
  },
  safetyAndSecurity: {
    count: 10,
    items: {
      173: "9034c5a733cb21ac0529fb2e12861084f7c8f69ed87a567487b6db466114dfdb",
      174: "0769e7827785b3e68d90c192842e89356c20eb02241970d71ae84e0100378895",
      175: "9ad359dfd45e1e36486cb798eddb03103fdaeb9ea15425b25ee5f245b84edaaa",
      176: "7be6010ca8879dac12b72cc3b312556ba245d88073143c1f8c0060cb7b8bf224",
      177: "dbd03e8852d37a925547f627930f6e6264acd27f850f02924b3a8aefa6f6435d",
      178: "2786346276b7fbc41da0b2876a810116602262c7ab20eae0d1114cf39cc30f15",
      179: "7b9ce7388da2961a03f86e554ed752fc5f47612102d41a0ec1e14fb3f0f861c8",
      180: "7f0beffd3e70dda2d1a4662c1f513d401c9ae1829f3d7729eb28892e5012e0dc",
      181: "307a683eb60cc1b9f25377f53d9f9cdeeaf67b66d63c3d65c4a1c3e8a418d95e",
      182: "286543e3b732b066d1c96f88d38a9b6d2ace4c28258561606477f15c63490b8d",
      183: "2a7c96360739236c57285d9c3a6deaf56cdce12e57720889c01b7adfcc3bcf69",
    },
  },
});

// IDEM I-SP study guide. Restrict process-specific work to ponds and lagoons.
// Include the lagoon BOD timing scenario from the broader monitoring module.
const indianaISP = plan({
  pondOperation: {
    count: 12,
    items: {
      80: "c488fe6d6ada5550324a9484c7aeacc5136590186dad8ead0722e3781935b39a",
      81: "e97ced68d398c5d8e1c7675119c9d8cca93639fdba03fce09dc17e7e1c2f1e14",
      82: "99f9922c8353890690b4535f776b01db67347600a030a614c13cdd6a8df4fb57",
      83: "88d598ba09e524775a6d6b825216f55193024b2181e2c31fc38169bb0083b8a4",
      84: "be0ddc3d6c48189baba8c921797f888824942d81f74032e998ea876ddbbc6af2",
      85: "a6675dca42d9b58d7c69697ba961d24b7251907225d110263398b90691d8bd52",
      86: "4c82fa1f3555a88422c77c54db4616c868b3668dbf510f7ae28ea4b981f15b31",
      87: "3112350c15d4469aab84f0c270f90252980450a86d73d76a71aa443c93762297",
      88: "b53ecfe66e4d02cdca8bae2ab45110e07aea038364b172eb66945a69a6b3f819",
      89: "7f98317562af492d5a432f4b28165c72df268a32632a739eb942b2ca7df077ea",
      90: "73eba67bff69a1e052f88aa13ef6514a966600b748f02847951e09fa5033de72",
      91: "d3ce0a9f0c34fb38451ac667615e3c7ea9178a55f55cf0358c82e9df7243f417",
      92: "ce639a2a1d9f610369d4d996a87a16968981362c9ccbeb6cebf66f2f09e6cc9a",
      157: "5317da29c2c853c4183f4fa48da9a48b22be5ad949ae5c8839639437a2e29e42",
    },
  },
  pondMath: {
    count: 5,
    items: {
      217: "04c1395ac9b7e2574e678f3da4a9ef812205ab2e2d0784f3a59e15dc11addd39",
      218: "6ee965f8772cd2532b2af3c9cf7a1e930b040a3a079ca528437bd4d1f670ad75",
      219: "6dc7374a80531be5bcaed130035a0c9522637f80c4f04168804c978526260c4d",
      220: "c41d1f21b3aefaff5978a4254f0d7d7236c81a43953c774d55510b8d997e752e",
      221: "d525ce106595382610e8b2f02b2fc7e71bce8b7c20a4867b4a52eebb2aa40ed7",
      222: "70a431e09239bd98797bbdeac39af12d218da571a1f11c4a61c21968b0e9d214",
    },
  },
  monitoring: {
    count: 9,
    items: {
      142: "96f805348928c02467270c95b888897a147cc919532ce8025eed32231d52c228",
      143: "b06dcfed6f5f23f2fb5449683c0df86073296929c680c91006cc64c67d39f6a6",
      145: "6e95e4a6bfcba80d81dd65a91859a861a4da8b07561786178e66f4349755d620",
      146: "dc65989db942404344dd60256bfdce380adbd334689869111399eed6a435e43d",
      147: "6c35bce73ff2996be32a506f5d6cedb469b946ed06b6c79043cea765b232b163",
      149: "de60060d3b3823565e34bee6b057f462fac630ce53d86f23b7d55a96b0c6b7e9",
      150: "69d5496b25c7769f50ff378e5a0cc0d6aa460f0812adc8f12de1e27716e49e14",
      151: "ca8adf13f3ea262f3b9b0647435622cf08516f380db21baf7ff34ff4d66aba34",
      154: "18bb2410af6349ec44725e000c0d524943190963821f78b8007abf9208561697",
      156: "2e4811022f8ba168afd55a9d14fa78e433b5785f59fa273a0c6cbebd47dd74ca",
      159: "b16d25767127f22f6bce7b891f8b129f97ff98338f90d0e94e7a7c56e886450f",
    },
  },
  laboratory: {
    count: 8,
    items: {
      160: "4158a0f27f755b4b31136b547860e5a11d2960d7d54b6e8b101480d86e948dea",
      161: "371cf7cca6f7830345fc86f72d1d7d46f799e9552c55b77e83d969d2a49a7a17",
      162: "5531e33b282853dccdd8429604275e559a1437e97c7f1d4c8283a5226f601f1e",
      164: "a1ab43915a9eb7b22e0b631bc648ca92e993907cbc2e5892b1aaba804270b646",
      165: "3080c261f9262154257abf7e4e004343fdf9ff73d3e10b7919f93b6043cd2c78",
      168: "469f2aabafe7f6182ebb8d76074e5b979ddb07535a9f334a536150924b6b5e14",
      171: "8e6fcc7f6a2d4bd37a965d320a3da2e71ab4098b12666c8b5f091975e4c74009",
      172: "56a97ec84a43bae1ed0e506371e96df34f089662e647cdbc1fd414de69a505e1",
      173: "febe1adc7dedf60a461c627a0ceb865411ba31f1e46b00331c3b41d5cb8039d1",
    },
  },
  safety: {
    count: 7,
    items: {
      174: "6eb0b27827fceae6022ac6d9e5351f6cea43ef9ea3d3b83290a9b59fd109ef4e",
      175: "e3eb67f7198da95e50c0ef499a24f920cfd4bcace855ef8dc1c34851eccf3878",
      176: "962250b4c04722622e2769381ba4b939f042b3dfae132c5cb3fbc968e919084d",
      177: "e9e48a76f93860e4958411681dd8bb4635a85b5f4d37372f7603f1074ac566d2",
      178: "6abbe4e814e28d80ab70173fd36aea76a16fdaaaf1d8cfcdf82158999c5d0e15",
      179: "6c93dd2015775219a070c5c81a1327acdf1a54d17c9f3ca3221dba9b8748622a",
      180: "6f7c2e8d14e4eee47f692ccdc59d5017f318fbf6749369d0859d1a657147dc4f",
      182: "d8c95b5b7444f0fa66772d579a5c38df61b6ece77ba1a15e5d51bee0a632da3b",
      184: "17b248e1d2dc4c5bbf332136404258b5c9ef9f43931a4efd87b54e3a5be455f9",
      185: "28ab7cbe269ee371841025b600e209ea513d82876e6a3d3f8f5b1b6b277083c2",
      186: "78864f264c130335d756a45d188ae3811e7139f87d78515ecac2bbd21777ffa1",
      188: "5fbc6a14ea5a8297160993de2d53b9dbdcee538cdbfcac3b8e9a240c0cfe1be1",
    },
  },
  fundamentals: {
    count: 6,
    items: {
      21: "392294ca537f6e6e1b78028233b0c4594b10f67e02c569817aa1a10604dd5836",
      22: "ce217b3c53d75ebb9b94fb85e290fe0ac89b352df16eb313bb28d26d2a66c10c",
      27: "dbee1f1e9d3260af15ec20a05f68376fdfa8b67b65e997a057b0f13d442fff9e",
      97: "4a7ee47a089125f048678c5309270b79cf979141d6ae5833cf7711766010d090",
      110: "34ab8af231e0e52f169c2b47ee301e6248d110b5231d544e74d1c0f2631131ea",
      111: "ed685db9409611d23527eedf505ddfddf5eb765da6fa45c1ca975954096ad813",
      116: "3c17b0d1404814478703d7c547f5513f841190aa6e967444c42a336091a4e3c1",
    },
  },
  monitoringMath: {
    count: 3,
    items: {
      243: "10fca94c08b72a26705ed540dc10b79a48ff68adc1463d6425475d47a99dc784",
      244: "b753142dee736823db0c73836953916a2281a1c79213ba7296c83e3a5dba10db",
      246: "059f071ef659b412664d1e8bb2f683cc450c54accc29b4bf0d8882d3e23dea06",
      248: "1fb618f533662e7a46c59172b00ac29b80ac68f17b242746f1765994b1da2291",
    },
  },
});

function matchesContent(item: Candidate, expected: string) {
  const digest = createHash("sha256").update(JSON.stringify([
    item.id, item.module, item.question, item.options, item.correctIndex, item.isCalc === true,
  ]), "utf8").digest("hex");
  return digest === expected && canSnapshotMockSteps(item.steps);
}

export function selectMunicipalGradeQuestions<T extends Candidate>(
  courseKey: string, grade: string, pool: readonly T[], random = Math.random,
): T[] {
  const blueprint = courseKey === "fl-wastewater-treatment" && grade === "D" ? floridaD
    : courseKey === "in-wastewater-treatment" && grade === "I-SP" ? indianaISP
    : null;
  if (!blueprint) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Unsupported municipal mock exam grade." });
  }
  try {
    return selectMappedMockQuestions(pool, blueprint.targets, 50, item => {
      const entry = blueprint.byId.get(item.id);
      return entry && matchesContent(item, entry.hash) ? entry.area : null;
    }, random);
  } catch (cause) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "A complete mock exam for this grade is temporarily unavailable.",
      cause,
    });
  }
}
