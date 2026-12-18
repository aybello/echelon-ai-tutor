import { createHash } from "node:crypto";
import { WASTEWATER_MOCK_AREAS, type WastewaterAreaQuestion, type WastewaterMockArea } from "../shared/ontarioWastewaterMock";

// AI-assisted classification of the Ontario Class I expansion against the
// linked WPI outline, pp. 7–8. These hashes identify content, never approval.
// IDs refer to questionNum. Changed questions require a new classification.
const processHashes = new Map<number, string>([
  // BOD mass loading
  [2291, "b03ffa6081c9f8244dfa8818f41732fba8dd79798a0f252e1f5e17ec6f9f7f5d"],
  [2292, "113da623c28ae4ef6eca9d4ab2baac465d27ccd97da904c9f751bfab7a02a5e7"],
  [2299, "d0682ac7af3cfc8481849bfbe71f1a5ac56e231fceb399759980ad9c48d46d35"],
  // Clarifier overflow rate and detention time
  [2293, "efa6746921c7fe09169ce29306697775abae2122dcb9c14350fa3af6f26ffaea"],
  [2294, "8cf363c37c74f2c99cea3f0b756687d04f927604903c607876b004e62f5b8d21"],
  [2341, "9fada19e03508d66c4e43696fe5f659f98a626e3107b589b1b5aa4c4f193f55a"],
  [2342, "f815f6efacd3143f4e870189f0574df2ef34b3ad11f53d000c77b1e3a3e7f158"],
  [2346, "8c5130e237fa74470e6299358e903b05920e8b05f2721d6cd06fd68101b6c80a"],
  // BOD and suspended solids removal
  [2295, "e8c3119b254d895aaedd03b814269145787f7cf7e7051fdc31060be77b7949da"],
  [2296, "30c0d77498e54e64e00f5343139caccef1f29c46aacc0b09f74af99451fa5ee4"],
  [2300, "34c4127188c0bc44c7bf8894e056adf850fbe3bbeaa3c3098f96b7280973c775"],
  [2449, "d5f72af5f355f43c08314142ce7ebe0a374cffadcd6b8a711f6ff76aff14603a"],
  [2450, "c7e5f2ef4ae33ecb129e5db140ab94fef6750da314b8779eb4842a31b951e4ee"],
  // Chlorine and alum feed mass
  [2345, "c3824724a223dbb3f5f9b441236795837496b5adf7bc901413510134918e4a9f"],
  [2350, "b7b6900e30ce67bc0e2aeed1adb14dcbf9ed68fe77d7d3adc11d2a2a99850e07"],
  // Aeration detention time
  [2391, "cd7d13051848f345223114447588671b80e67696e8ae47daa7cdb62bd558a90b"],
  [2395, "07bed8764ad821054294f1e3430cd27e09a5f889d92239d1a769dad7eeb6f762"],
  [2399, "383d4f226dd3a0b96e00e6270d1fd995557ae60e035d8abd914df9c996177e43"],
  // Activated sludge food-to-microorganism ratio, reviewed BOD₅ load and MLVSS inventory
  [2392, "d1ba0f973dd233f9b559134d021074296971db6ced2d51fb694c8926318d84bd"],
  [2396, "dc8fc7f533de9d54ad17e93f7f6168c8f55425eb852b8b501ce6ebfe297cbae4"],
  [2400, "cb5ef186a6424a15ed3ef88fc5d234e1fb00c8d7fe15a4bc6b9d2b8560efc52f"],
  // Dry solids inventory and cake production, revised capture basis for 2445
  [2444, "795f506d91d659459f87898311f5eeb11f136f5b2f06f5affd6f325d103a169c"],
  [2445, "dabbcf1e6db0286a859e47cd024c67677fb2b0f8127b0eede9c459446c903eb0"],
]);

const laboratoryHashes = new Map<number, string>([
  // Sludge volume index, revised 30-minute test for 2344 and volume normalization for 2349
  [2344, "288721a4d099d76e36c34aaf9d6da7b7ab1d9d48e0678193f1506e084ed56b56"],
  [2349, "d47dc1ab9fee17cc90504ecaa219c1079bd54f5923362497a3a1923d3464c344"],
  // Gravimetric percent solids
  [2443, "88270fad93b1edfb0e42dbf699f0a8de81d5730146a091bc9cccad7c3b2e326c"],
]);

type MathQuestion = WastewaterAreaQuestion & {
  id: number;
  question: string;
  options: readonly string[];
  correctIndex: number;
  isCalc?: boolean;
};

export function reviewedClass1MathArea(bankKey: string, question: MathQuestion): WastewaterMockArea | null {
  if (bankKey !== "class1-wastewater" || question.isCalc !== true || question.reviewStatus !== "approved") return null;
  const { id, options, correctIndex, module, blueprintObjective } = question;
  const expected = processHashes.get(id) ?? laboratoryHashes.get(id);
  if (!expected) return null;
  const digest = createHash("sha256").update(JSON.stringify([
    question.question, options, correctIndex, module, blueprintObjective,
  ]), "utf8").digest("hex");
  if (digest !== expected) return null;
  return processHashes.has(id) ? WASTEWATER_MOCK_AREAS.process : WASTEWATER_MOCK_AREAS.laboratory;
}
