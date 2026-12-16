// Authored study cards for the free 429A course, written only from the eight section notes
// (server/private/machinist429aLessons.json) and checked by an AI review pass (December 2026).
// No practice or mock question, key or explanation is used.
export const MACHINIST_FLASHCARDS = [
  {
    "id": "A-card-1",
    "area": "A",
    "front": "What do the nominal dimension and the ± value represent when calculating bilateral tolerance limits?",
    "back": "The nominal dimension is the starting value, and the ± value is the allowed deviation on either side. Add the deviation for the upper limit and subtract it for the lower limit."
  },
  {
    "id": "A-card-2",
    "area": "A",
    "front": "What is the total tolerance band for a bushing outside diameter specified as 25.00 ±0.05 mm?",
    "back": "The upper limit is 25.00 + 0.05 = 25.05 mm, and the lower limit is 25.00 − 0.05 = 24.95 mm. The total band is 25.05 − 24.95 = 0.10 mm."
  },
  {
    "id": "A-card-3",
    "area": "A",
    "front": "What does Ra mean on a drawing, and what does a smaller Ra value tell you?",
    "back": "Ra is the roughness average, specified in micrometres. A smaller Ra value means a smoother surface."
  },
  {
    "id": "A-card-4",
    "area": "A",
    "front": "A part passes inspection using the setup references but fails using the drawing's datums. Which result counts, and why?",
    "back": "The result measured from the drawing's datums counts because the drawing establishes where the part is measured from."
  },
  {
    "id": "A-card-5",
    "area": "A",
    "front": "What should you check before cutting material if you are working from an old printout, and why?",
    "back": "Compare the drawing revision against the current release. Working from a superseded revision is a common cause of scrap."
  },
  {
    "id": "A-card-6",
    "area": "A",
    "front": "What can happen if you measure a part without first cleaning off chips, oil or coolant residue?",
    "back": "Chips, oil and coolant residue can shift the reading and damage the gauge surface."
  },
  {
    "id": "B-card-1",
    "area": "B",
    "front": "In D − P, what do D and P represent, and what does the formula calculate for a metric thread?",
    "back": "D is the thread’s major diameter and P is its pitch. Their difference gives the tap drill diameter."
  },
  {
    "id": "B-card-2",
    "area": "B",
    "front": "What tap drill diameter does the formula give for an M6 × 1 thread?",
    "back": "Tap drill diameter = major diameter − pitch = 6 − 1 = 5.0 mm."
  },
  {
    "id": "B-card-3",
    "area": "B",
    "front": "What does TPI mean on a hand-saw blade?",
    "back": "TPI means teeth per inch and is used to specify blade pitch."
  },
  {
    "id": "B-card-4",
    "area": "B",
    "front": "For a thin tube wall, should you choose a 24 TPI hand-saw blade or a coarser blade, and why?",
    "back": "Choose the 24 TPI blade. Its finer pitch helps keep at least two or three teeth in contact with the thin wall."
  },
  {
    "id": "B-card-5",
    "area": "B",
    "front": "Why does an off-centre punch mark matter when drilling a laid-out hole?",
    "back": "The drill can start away from the intended intersection of the scribed lines. Once drilled, the hole cannot be moved back to its intended position."
  },
  {
    "id": "B-card-6",
    "area": "B",
    "front": "What can happen if you use a coarse-thread tap drill with a fine tap, and how can you prevent the mismatch?",
    "back": "The hole is too small for the fine tap, so the tap is overloaded and can break. Confirm the pitch on the drawing before selecting the tap and its matching drill."
  },
  {
    "id": "C-card-1",
    "area": "C",
    "front": "What does section thickness divided by blade pitch calculate, and what does each quantity represent?",
    "back": "It estimates the number of teeth in the cut. Section thickness is the thickness the blade passes through, and blade pitch is the spacing between teeth."
  },
  {
    "id": "C-card-2",
    "area": "C",
    "front": "About how many teeth are in the cut through a 50 mm solid round bar if the blade pitch is 2.54 mm?",
    "back": "50 mm ÷ 2.54 mm ≈ 20 teeth in the cut."
  },
  {
    "id": "C-card-3",
    "area": "C",
    "front": "What does a blade rating of 14 TPI mean?",
    "back": "The blade has 14 teeth per inch."
  },
  {
    "id": "C-card-4",
    "area": "C",
    "front": "Which blade is better for a tube with a 3 mm wall: 14 TPI or 24 TPI, and why?",
    "back": "Use 24 TPI: it gives about three teeth in the cut, while 14 TPI gives fewer than two and can snag or chatter."
  },
  {
    "id": "C-card-5",
    "area": "C",
    "front": "What cut defect can result from running a band saw blade with too little tension?",
    "back": "A loose blade can wander and produce a bowed cut."
  },
  {
    "id": "C-card-6",
    "area": "C",
    "front": "Which is better for a precise blank length and a clean face: a cold saw with a carbide blade or an abrasive cut-off saw, and why?",
    "back": "Choose the cold saw with a carbide blade: it leaves a clean face with little heat and little burr. An abrasive wheel generates heat and burr, so the face needs cleaning before measurement."
  },
  {
    "id": "D-card-1",
    "area": "D",
    "front": "On a drill press, what does N = 1000 × V ÷ (π × D) calculate, and what do V and D represent?",
    "back": "It calculates spindle speed N in revolutions per minute. V is cutting speed in metres per minute, and D is drill diameter in millimetres."
  },
  {
    "id": "D-card-2",
    "area": "D",
    "front": "What spindle speed is calculated for a 10 mm drill at a cutting speed of 25 m/min?",
    "back": "N = 1000 × 25 ÷ (π × 10) = 25000 ÷ 31.42 ≈ 796 rpm."
  },
  {
    "id": "D-card-3",
    "area": "D",
    "front": "What does feed rate mean when drilling?",
    "back": "Feed rate is the distance the drill advances per revolution."
  },
  {
    "id": "D-card-4",
    "area": "D",
    "front": "What can happen to a hole if one cutting edge of a twist drill is longer than the other?",
    "back": "The drill cuts an oversize hole and may wander."
  },
  {
    "id": "D-card-5",
    "area": "D",
    "front": "If a hole is the correct diameter but in the wrong place, which two setup factors should you check?",
    "back": "Check the layout and clamping. They control hole location, which is a separate requirement from diameter."
  },
  {
    "id": "D-card-6",
    "area": "D",
    "front": "What cutting speed does a 10 mm drill have at 760 rpm?",
    "back": "V = π × D × N ÷ 1000 = π × 10 × 760 ÷ 1000 ≈ 23.9 m/min."
  },
  {
    "id": "E-card-1",
    "area": "E",
    "front": "On a lathe, what does N = 1000 × V ÷ (π × D) calculate, and what does D refer to?",
    "back": "It calculates spindle speed. N is spindle speed, V is cutting speed in m/min, and D is the workpiece diameter in millimetres at the point being cut."
  },
  {
    "id": "E-card-2",
    "area": "E",
    "front": "How much does the workpiece diameter decrease when 0.20 mm is removed radially?",
    "back": "Diameter decrease = 2 × 0.20 mm = 0.40 mm."
  },
  {
    "id": "E-card-3",
    "area": "E",
    "front": "What does the lead of a single-start thread mean on a lathe?",
    "back": "Lead is the distance the tool advances along the work in one revolution. For a single-start thread, it equals the pitch."
  },
  {
    "id": "E-card-4",
    "area": "E",
    "front": "What can happen if you check a turned shaft's diameter at only one location, and where should you take readings instead?",
    "back": "A single diameter reading can hide a taper. Record readings at the datum and at the far end of the shaft."
  },
  {
    "id": "E-card-5",
    "area": "E",
    "front": "If an unintended taper changes with cutting force, which cause does that pattern point to?",
    "back": "A taper that changes with cutting force points to deflection. A steady taper points to set-up."
  },
  {
    "id": "E-card-6",
    "area": "E",
    "front": "What tailstock offset is needed for a 200 mm shaft between centres with diameters of 32 mm and 28 mm over a taper length of 100 mm?",
    "back": "The diameter difference is 32 − 28 = 4 mm. The tailstock offset is (200 × 4) ÷ (2 × 100) = 4 mm."
  },
  {
    "id": "F-card-1",
    "area": "F",
    "front": "On a milling machine, what does N = 1000 × V ÷ (π × D) calculate, and what does D refer to?",
    "back": "It calculates spindle speed N from cutting speed V and cutter diameter D. Use millimetres for D."
  },
  {
    "id": "F-card-2",
    "area": "F",
    "front": "What is the table feed for a 6-tooth cutter running at 600 rpm with a feed per tooth of 0.10 mm/tooth?",
    "back": "Table feed is f = fz × z × N = 0.10 × 6 × 600 = 360 mm/min."
  },
  {
    "id": "F-card-3",
    "area": "F",
    "front": "In climb milling, how does the cutter move relative to the feed, and where does it enter the cut?",
    "back": "The cutter moves with the feed direction and enters the cut at its thickest point."
  },
  {
    "id": "F-card-4",
    "area": "F",
    "front": "Which milling method should you choose on a manual machine with backlash, and why?",
    "back": "Choose conventional milling. Climb milling can pull the table into the cutter and break the tool or the work."
  },
  {
    "id": "F-card-5",
    "area": "F",
    "front": "What happens if you re-clamp a workpiece and fail to notice that its datums have shifted?",
    "back": "Every dimension that depends on the shifted datums changes. Check the datums after re-clamping."
  },
  {
    "id": "F-card-6",
    "area": "F",
    "front": "How many crank revolutions per division are needed for eight equal divisions on a 40:1 dividing head?",
    "back": "Crank revolutions per division = 40 ÷ N = 40 ÷ 8 = 5."
  },
  {
    "id": "G-card-1",
    "area": "G",
    "front": "In V = π × D × N ÷ 60000, what does V measure and what do D and N represent?",
    "back": "V is the wheel's surface speed in metres per second. D is the wheel diameter in millimetres, and N is the spindle speed in revolutions per minute."
  },
  {
    "id": "G-card-2",
    "area": "G",
    "front": "What is the surface speed of a 300 mm grinding wheel turning at 1500 rpm?",
    "back": "V = π × 300 × 1500 ÷ 60000 ≈ 23.6 m/s."
  },
  {
    "id": "G-card-3",
    "area": "G",
    "front": "What does dressing a grinding wheel do?",
    "back": "Dressing restores the wheel's cutting ability and form."
  },
  {
    "id": "G-card-4",
    "area": "G",
    "front": "If a smoother ground finish matters more than faster material removal, which grit should you choose and why?",
    "back": "Choose a finer grit. It produces a smoother surface but removes material more slowly."
  },
  {
    "id": "G-card-5",
    "area": "G",
    "front": "What happens if a chip is left under the work on a magnetic chuck, and how can you prevent it?",
    "back": "The chip lifts the work and distorts the grind. Clean the chuck before each part."
  },
  {
    "id": "G-card-6",
    "area": "G",
    "front": "Which instrument should you use to verify a ground diameter instead of judging it by eye, and why?",
    "back": "Use a micrometer. A surface that looks fine can still be out of tolerance."
  },
  {
    "id": "H-card-1",
    "area": "H",
    "front": "What does √(30² + 40²) calculate for a straight CNC move from the origin, and what do 30 and 40 represent?",
    "back": "It calculates the straight-line distance. The numbers 30 and 40 are the coordinates of the endpoint."
  },
  {
    "id": "H-card-2",
    "area": "H",
    "front": "What is the nominal time for a 50 mm straight move at F200 with metric units and feed-per-minute mode verified?",
    "back": "F200 means 200 mm/min in this mode. The nominal time is 50 ÷ 200 = 0.25 min, or 15 seconds."
  },
  {
    "id": "H-card-3",
    "area": "H",
    "front": "What is tool length compensation, and which code applies it?",
    "back": "G43 uses a tool-length offset to adjust the Z height for each tool."
  },
  {
    "id": "H-card-4",
    "area": "H",
    "front": "Which verifies a CNC path without moving the axes: controller-approved simulation or single-block mode, and why?",
    "back": "Controller-approved simulation verifies the path without machine motion. Single-block mode still moves the axes and does not ensure clearance."
  },
  {
    "id": "H-card-5",
    "area": "H",
    "front": "What happens to contour size if the cutter radius is entered incorrectly?",
    "back": "Every contour is machined too large or too small."
  },
  {
    "id": "H-card-6",
    "area": "H",
    "front": "What should you do if a CNC program revision affects a feature that has already been inspected?",
    "back": "Re-verify the affected feature."
  }
] as const;
