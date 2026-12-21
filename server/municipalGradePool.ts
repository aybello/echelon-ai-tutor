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
  explanation?: string | null;
  steps?: unknown;
  tip?: string | null;
};

// Echelon practice mix, not official topic weights. AI-assisted scope review
// of the dedicated FL and IN 250-question wastewater banks. questionNum and
// exact content identify the reviewed version, not regulatory approval.
// Do not silently include replacements, even within the same module.
// Digests are fixed from the reviewed local bank-250.json versions, including
// their solutions; never regenerate them from a runtime or replacement pool.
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
      77: "70274c2dbef098a00a26902d02a67c883f24343b9a179ee5fda36a9a4eae2a21",
      78: "aed40fc3960c9f6e28f5d19d3f336b9f146cf69755145cf9b1f2dc96080c976e",
      80: "d56a1de229a40b702c32921beaf9475d04e2c05aeb0a775a6683f22d73f48db2",
      81: "3fab97d9aad4d3b9b1adc9ab70df8ec9de823fd63705440d2c8d1844d0892434",
      82: "fb3d0a149b562e3bc3ca8738d32812a0b992c27a1606b840d29c9e4971781436",
      83: "f586122eb84e92ea2c8c40265a5e378429ad42659348875f667b0d1e823d4772",
      84: "f62c82d6491c8aa55bea7fbcf09258c71ab832d3c82d89d24da44625f94434c1",
      85: "822283848bf5385dff2b83d0defabc2e9e77310e74c1637dde1fd7298d21bb78",
      87: "643d4fc9637b1ed52318ab417440caf78eb13cec2de9851de4ee971409ae852d",
      88: "059b88a5192c2321faccb5498bfb00df59daf2c09d5fc0c46fffbcd3ddd1bae7",
      149: "92903caf4e70b1950b8116ca58712ce8661cbaaf7899918e4470a69800fe01c6",
    },
  },
  disinfectionMath: {
    count: 4,
    items: {
      222: "2db98dc14bc7f813acea9a31898a03d667140c7ec37d79153b209080a0ef4fdc",
      223: "ffb9282a92637fc1bdaecb3cff94fc94d63bab8a4ffff856d609c4cd8a7db360",
      224: "a56b85d89f40e5f4183e1bfa540414792bfa374038492387198095ed53210676",
      225: "dbf9e021bd4145253f87fb73463b1f734e30bcff14c989958302c0e214090cf6",
      226: "33bd90d8a1c4fa5eb2e016bf47182ee2093723357d74955d46bb01b4d367d851",
      227: "d669609a7e1ad9a754f3ed82ec5a8a9b2b77200255aa6e74842512f33126cdaf",
    },
  },
  clarification: {
    count: 2,
    items: {
      30: "fe6bc13a5cc727c083c70c625260f7fa4340589fddba0ddddb3522c4e1ca502f",
      32: "bb50b02084af563d13eb003ce20f6335fef3b6d7f808ebb25f19d2bbddec7854",
      34: "8ad37906135864d35217f97d5c1aa6585eb28d91592d56131a1a96f81f2b28f0",
      41: "c8e8c0e422c132f35c88d2e787bdb4f59776d315ab3bac394219e7c4d67dd581",
    },
  },
  aerationAndControl: {
    count: 5,
    items: {
      31: "c2fc734d6b39a7d36bea9db3035408ab8ac0550ca06062ae20ea238d3846bf95",
      63: "b5f9da1e94ae3389de81b02e1404209e3af1e6365e00568453db8683e895b5ae",
      66: "9fb4115453cb6b0cbf509cccfd44ae824cf69171a4e6f15ba7387405c9210821",
      75: "d1f57b82996175c7f1d2cab2e0821bfbd35175bb901df5d67b37917fa981404d",
      139: "265453ca25e24291704da6a0df22415c28cd1ed12c2588372fb9117723983537",
      142: "2e9ee7dd26818a5bdd056647607b9c0549347c69c46f94f227b70e1046a16029",
    },
  },
  equipment: {
    count: 11,
    items: {
      15: "7ea3f0a2f7e6989a7ee181ff30b206a826d3f5ad701ebd8d48199da28ecf6812",
      16: "bd7a5793e8cae6361e0285fdb34377837a07f5eaf3a60af70c61e44fa07eaf93",
      110: "93e1b03921d9a26b1717565fa873e66c87b196a98e10a81b1df03024b7f203de",
      129: "5401791714d9d01e5df67013d94e41e870eea83595df22fcfb1a45b8983d68b6",
      136: "41029b96e6a95def546032093c83cf069107f49515807d6e068ca6d0159d9757",
      138: "9c1e4992df151bbbe086fc32c2477a390f8a93f2985c025be89a44d02171b035",
      140: "046fd26649a3169e749dfa66a9c5cb77922d1321c6dc31fb6cb5edd2ab4f01be",
      141: "8e1416291a3296aa3c78ec222674e5310e916325fb7af64327f332670623bdf8",
      143: "7233c5858f063dace68cdd034323c399c8b192b54d539ee93ec1aa13ec60643e",
      144: "8bff2507b3ac3e7e2f7f93694450794552f74befafd8d5f46b900855c3de449b",
      145: "fab0c2bf75fb863d30b766037400d2c4b42f12e53dd11feab8d4e4648c2b8354",
      146: "857218d2be653de71c194826f60543c4047c8bc0776d9edca4c3e3f003438a68",
      147: "3a0bce50b0a1497336ad34a9831cee9b35b947897154a61ab4741239126bfef2",
      148: "a4e009491b2a4603de9fb58662c2253ae71d8a479223abe2f68c75cb98dda494",
      165: "9dc6d46f5c6b07dd165545e5b36c85d62e2b4d42280c659b6e8d3493082c691c",
    },
  },
  regulationsAndRecords: {
    count: 9,
    items: {
      1: "af19312b5d68fd0794a33135e305ef8d2cc3e5722b4cd6ea74952d579cd17320",
      4: "480fbce037f351836f3be434edc0d2d5455aa4a7fb548ca08da216fc4e187f77",
      6: "dc14f6bd72b656b0607f94481f2b8e964a58c6395565814ba4773eac6b62ccd2",
      163: "2c632751a1c7b87c227c25a831e0c1f4d293cc55a6a8250eeb04b1541f26a446",
      164: "9a3bc2c6b6400fde4f7db158da6238f28d3e9dc01e93831437f9b03068f167f9",
      166: "3c28bcd7e93508cdeeb830fd7f44a4123b9c0f547cec717bd641ef9fb2d3c32d",
      167: "e85ff4ac61e6ec6f5805d35f56d53ac5f350a05912b482a061f70b4c8117a53e",
      168: "0ac05840ee7de611f396c362d22c26581f8c7256793f63ea51ac29024c5a1897",
      169: "8957c66f23fc636490d77d000beab89aa372eb6a421230363c60845d0b40438a",
      170: "afacfcfbea80c0ef18cf01e60c582c881bff4518514a932aa1bc6a89d97117ac",
      171: "6e2e42a4da372c46b1daa528675078e15e2b5c88894262c3d926aea9c26a235d",
      172: "d34fe85246545bcc1400e4400934914a74db38d1f0503df447f7bd4311e02d07",
    },
  },
  safetyAndSecurity: {
    count: 10,
    items: {
      173: "ab2abe2cfcada8d0fa89edf76329108abc6d001362ce3f8feec95ae1b11b886a",
      174: "e6d59957e5c9fcf030da22aa2e2a56b1dbce7833b6081e91a2b0ca12634fe954",
      175: "18b159d5a53cb28c4e86a5b380744e7461fdb522866afd77708248ec20572b15",
      176: "66498e69cb2809f528284c9af5fe8be54823ee8d18f45021cd27d31e3a83cb45",
      177: "2dab1e75ac2cdd2f6af0d2ab24da8854a0e16fb1fc4230dff2dcfc859eeb3cf4",
      178: "b0882b4e660912f125eaff38b24d5bdcdf315906c14180c3c8e09aaee05b4522",
      179: "7c15bebed12c72d22350c6931cde9f22ae2226a0774f901255a4d9db0507d1f9",
      180: "6ee2df2bc027e53ec0a3d915bbb13d83f97f04a62dc11379e77351cb75e90f1a",
      181: "ba144b28b26aabee687a5951709b700de7eb8da3d813e544044b1a9a515c2952",
      182: "756deade03ce000d87c33100aed8cac697152cd637302ac87e4ff0a540e24e3a",
      183: "3fe063521dcbe08271363528c7221a5c7e0993e10b55484ea8999481e82a90ff",
    },
  },
});

// IDEM I-SP study guide. Restrict process-specific work to ponds and lagoons.
// Include the lagoon BOD timing scenario from the broader monitoring module.
const indianaISP = plan({
  pondOperation: {
    count: 12,
    items: {
      80: "11182610c0b5a81f3c2e173c3a4c74f158f39d157cc7d0aeeaa8790f75bbbf8c",
      81: "943472c41c6f8475b6c4671d9833dc460753ca5c5777c836696106c3b9c275e6",
      82: "5dcedd2fefd059ed2761ac54c826cc6ee9368cc60e9a66c901c1affdf84d5e16",
      83: "29beaa302dee57657165b4166fe85a26a8ff22d00cb1f713fded10926feb18e1",
      84: "03630cb949e2475dbd2ebf74a2cde5ebd76fe5a5e4b383455af31d32a6cf83fd",
      85: "6a893df453c4b300ac9f19f1fba95b6ef671e5f9444ba89608866e8b4fd6483d",
      86: "82f67559b353bab7842c90d507d1ddf8a1136b3a6d673880a5f44ddeb410de64",
      87: "4ba4e005831834c8e1c81c6b31e0a1f2359b8c247a8f9beacb356bfc79cd5777",
      88: "92ff656def2f718d8fc3d39abf15026144040994b76cc336ebee07e55bab9ffa",
      89: "05bcb71370da775cd4b85886820adb770a2c5c5c90480dae1fc20757ee8def2d",
      90: "56d85f43e0fcdad8e33dfbe64cd1a29f397053fa18f6b23534074f686b8c3a22",
      91: "7afffeb92f40a66088ba52cbe463a71dedd1040825bb800503d20e9ddf7b3ba3",
      92: "e87a0263ec9d2d50269120bc0281978229ed7c2d5d37ce5d873e4a50f5ce98d1",
      157: "575e8ecfaa6d9801190ba4cf4419f8a93aa0e418d53a9693b4ebda2b9319b79c",
    },
  },
  pondMath: {
    count: 5,
    items: {
      217: "8439eccc226ce3a31d3e88973659ad9fe8ce0d2a3a2991c63b4ae973ffcf9946",
      218: "87c6441b72b5a4a5571e352392ee6d6590d26ac2bb25f3c314e1226b2eed59b7",
      219: "ebf1885faae8cd4526a154451ed8c4f8471b50b56b3194f3371fb9bf820dead2",
      220: "222743038dc74b70f2394975d81a7b449caa3f33f48c58f03328e416318dc947",
      221: "2013acadff362bd8f8d04e43f3498fa2ced3c5b2ad4b59accc30a03bfd48ad62",
      222: "881619418fdce8891bbdf6e2b42c5a5ab4ec9c495eaf721e8c12129cef80ebf7",
    },
  },
  monitoring: {
    count: 9,
    items: {
      142: "efc3efade1ec831ad25541ebe39b58f1062572ead0dded6f5a497982204d3a71",
      143: "7af3982ed97d48a9f1472244b8169e36c0bd22edb54a913e0107c07737816c3a",
      145: "1b097d414e34fe0324c67b74d3c5991645ebdde21d1f68cc67df4939745cf048",
      146: "5983012af01e3f7d42cc4f66233010f896337e2d83e0721faaf32d9e6dd40cfc",
      147: "2b8c3356a9f110dc0da4589522bfb052efa060fa070b3826d4a4c61dc8e9fa26",
      149: "95c5cadb0e5ba25ad21e196304427611b3c9b4ffcb92362902980ed436742a2f",
      150: "bdc81f4258d8d63ba63eb664e00fe8b62381fa77ba323619c18948c6c2896dd8",
      151: "6930d051073087e3521a245849e3469e6f6dc140e2496c792df6c319c741eeb5",
      154: "b0a39547a92c85d7cfba9ed71286e9de910959fac260032a5c35d07afcbbdc9e",
      156: "0aa554c4a6343ac8d4a0323ab1b46f8ef4007c6b23e078cda3511a3a1b08dbb1",
      159: "b49024708beec819affe25f384d2f41472d1a7d026c172c9ae2184d87795467a",
    },
  },
  laboratory: {
    count: 8,
    items: {
      160: "94d08160509c114ec5768e9f63a8b8484d1960cc1b66866206db8144e582bab8",
      161: "35545c22220351fdde223010d83bbb3c0b92e1d7b215079093ceaca0aca0389c",
      162: "c39432db5e2ad16c172c5a5b36ecc78366ba18b3225cef32139a20bdfe9da5d8",
      164: "9cbe43a1c3435f18a709df58c1ab0a93208b5c0b4906ecb76441ce56793f2ab9",
      165: "ed8e7c87243f02499f7eba874ac46f3d841bc6aa9e4ed5f9bf0bb13009b67a11",
      168: "a423611260a15385a6bf5526391538c952ab7063516453a5d7da1d17f6359509",
      171: "3ca3356b9a1e4e19064c2638e44dc8da40ace367238838d6b3d4c16dd1f47376",
      172: "db8072c58b6b8f69dbe905cb2244a0b79ca0f824fd1bb86fb6cd44c9c3557e85",
      173: "f13c6b6b70a6ebee06d6c3690840cd2adbbebd5d6fffdbd27749a49d7d63d473",
    },
  },
  safety: {
    count: 7,
    items: {
      174: "70c36c57bb380376ae1e47217d8d0f2d652362725e30a8a3f0356223b276a7a2",
      175: "0ad028fdde4a604969d30da188799dea384ce51cb3afc483121a46ff4451e468",
      176: "4d2d2ed694a17f69c3285070459971f34e9edfbe72e684b23d22d2cb66d2a0e0",
      177: "e98c1e1fd3762243a3fa090e3d621900c62ecdceb56cc078d9fd6068648d72ef",
      178: "bef03845cefd7e9585a963b99693aa865aaef835455a0baf2a5525b8a2eadfcf",
      179: "8199c6bdc365c72870e9d38e5e247df1f929630e2a58c2c381a0b6f77fc5772d",
      180: "496b19e5a1809bb384b67e58ea95d4868d770fd5aee2c7018ce046d105191f7b",
      182: "5e7148eaae188948ad338e79b4a0aaccbd40bfdcc84748bff782c794b5fc284a",
      184: "18e80132526860a337ac3f7e986c68d0e087f7dedf6e3cf5099458448b7bab69",
      185: "20c71b21febb0ea55cfb828222435c60e085c0899d037a732bf59923031bfe3b",
      186: "b91093aad2421c0d91a768d4d785755e939e7e683186fb0f59df256996f1fdc4",
      188: "f8a75cc05af08f37ab7555f8fe4b8b04c022cbd19c1021ece1f33584499fc43d",
    },
  },
  fundamentals: {
    count: 6,
    items: {
      21: "798151a189d12aab57359b4e7c6b613bca418947484d8788486c5dd82286f055",
      22: "bd5d2cc55f5ccfe36438c5552afd96d857aa78cde6cdbab23f5d1f982e69ca10",
      27: "4641493879dabe95494244618807467aa3612d96df1c3472c701dbb60cd574d0",
      97: "ec45de40c3378b9e4140f1752f13a59592e9985aa8efc0a8a76adcaa67f6b20b",
      110: "a458415bd6a298c06b6b2a5f5a3330b5b6ccaaddfaef19317a6ccb913922c590",
      111: "828c56d1d46ef4b0f02fb0f7f6b6e2d0b740941f2f87fa04bc8bf1906d2a1152",
      116: "77c214d052ae2b21e759e2219167491dccb874184733fca0a4fdfab0fd6d672f",
    },
  },
  monitoringMath: {
    count: 3,
    items: {
      243: "0fbe70dae1d77a6139778276c2fef5ed9da39e1f94cb3fd81b13934883eefe38",
      244: "2dddd2c223a619b347fd4387dead52fc8674574bebe1c3c6551e427da56ba981",
      246: "ed563d5919353edd17249c67b24be75f022c9f3d2fe59120caa893946e835d32",
      248: "b45d1540d6f81a9e45f15b1a5a0418fb6d60e858011677043f4cae8eea66c73b",
    },
  },
});

function matchesContent(item: Candidate, expected: string) {
  if (!canSnapshotMockSteps(item.steps)) return false;
  // Match the issued snapshot: absent nullable fields become null, and steps
  // retain their order and exact l/c text, independent of object key order.
  const steps = item.steps == null ? null
    : (item.steps as { l: string; c: string }[]).map(({ l, c }) => ({ l, c }));
  const digest = createHash("sha256").update(JSON.stringify([
    item.id, item.module, item.question, item.options, item.correctIndex, item.isCalc === true,
    item.explanation ?? null, steps, item.tip ?? null,
  ]), "utf8").digest("hex");
  return digest === expected;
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
