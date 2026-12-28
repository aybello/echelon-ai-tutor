// Keep this version independent of the served course. Review the estimates
// against the new practice items before changing it.
export const MACHINIST_PRACTICE_VERSION = "429a-2026-12-v1";

// These estimates describe the reasoning required. They have no empirical calibration.
// Easy requires direct recognition of one concept, tool or explicit requirement.
// Medium requires one applied judgment or one formula with the given values.
// Hard requires linked inferences, a sequence with dependencies or competing constraints.
// Unit conversion within a standard formula and rounding count as part of the calculation.
// Verified practice coverage of 115 unique IDs. 20 easy, 70 medium and 25 hard.
// Six direct calculations have explicit steps. All six are medium.
export const machinistPracticeDifficulty = {
  // A · Inspection, planning, safety and handoff
  "429A-A-P01": "medium", // Relate a position-dependent reading to a contact check.
  "429A-A-P02": "medium", // Preserve traceability as a material lot splits.
  "429A-A-P03": "hard",   // Plan the reference axis and grinding stock around expected distortion.
  "429A-A-P04": "medium", // Relate changing carriage fit to uneven wear.
  "429A-A-P05": "hard",   // Reconcile datum location, bore cleanup and wall thickness.
  "429A-A-P06": "medium", // Calculate tolerance width from two signed deviations.
  "429A-A-P07": "medium", // Establish the affected lot from the inspection history.
  "429A-A-P08": "easy",   // Recognize the residual heat hazard.
  "429A-A-P09": "hard",   // Sequence joint preparation, location and clamping under inspection conditions.
  "429A-A-P10": "hard",   // Coordinate load stability with isolation of trapped energy.
  "429A-A-P11": "medium", // Select a demonstration that verifies a repeatable hand skill.

  // B · Fitting, inspection and assembly
  "429A-B-P01": "medium", // Match dimensional fit inspection to the wear pattern.
  "429A-B-P02": "medium", // Choose a transfer method for actual threaded locations.
  "429A-B-P03": "easy",   // Identify the file feature that protects a shoulder.
  "429A-B-P04": "hard",   // Reconcile usable drilled depth, lead length and full-thread clearance.
  "429A-B-P05": "hard",   // Satisfy load-path and exit-clearance requirements together.
  "429A-B-P06": "easy",   // Interpret a standard contact print.
  "429A-B-P07": "medium", // Recover angular registration for a second broaching pass.
  "429A-B-P08": "easy",   // Recall the match-marking convention.
  "429A-B-P09": "medium", // Choose measuring contacts that resolve a narrow track.

  // C · Sawing and fixturing
  "429A-C-P01": "hard",   // Balance tooth engagement and chip capacity through a changing section.
  "429A-C-P02": "easy",   // Identify the saw arrangement for an enclosed cut.
  "429A-C-P03": "medium", // Translate one angular reference to another.
  "429A-C-P04": "medium", // Select a relief-cut sequence for trapped waste.
  "429A-C-P05": "medium", // Relate packed gullets to pitch selection.
  "429A-C-P06": "hard",   // Counter rocking and offset cutting torque in one setup.
  "429A-C-P07": "medium", // Connect directional drift to asymmetric wear.

  // D · Drilling, locating and hole finishing
  "429A-D-P01": "medium", // Reference cutting depth to a varying work surface.
  "429A-D-P02": "medium", // Substitute into the metric spindle-speed formula.
  "429A-D-P03": "hard",   // Infer angle error from contact geometry, then select the correction.
  "429A-D-P04": "hard",   // Accommodate radial variation while preserving angular accuracy.
  "429A-D-P05": "medium", // Locate support at the source of breakthrough deflection.
  "429A-D-P06": "medium", // Choose a corrective operation for a displaced axis.
  "429A-D-P07": "easy",   // Identify tap geometry by chip direction.
  "429A-D-P08": "easy",   // Recognize the machine arrangement for a stationary workpiece.

  // E · Turning and threading
  "429A-E-P01": "medium", // Substitute into the metric spindle-speed formula.
  "429A-E-P02": "medium", // Match the support to a continuous cut on a slender shaft.
  "429A-E-P03": "medium", // Choose an indicator traverse for cross-slide squareness.
  "429A-E-P04": "medium", // Infer which thread dimension controls the remaining fit issue.
  "429A-E-P05": "medium", // Select an indicator sweep from a face datum.
  "429A-E-P06": "medium", // Interpret a gauge contact mark before modifying a thread.
  "429A-E-P07": "medium", // Preserve a common axis through a turning setup.
  "429A-E-P08": "hard",   // Infer taper mismatch from end contact and determine correction direction.
  "429A-E-P09": "easy",   // Recognize how bar diameter affects stiffness.
  "429A-E-P10": "easy",   // Identify the cutting-height reference.
  "429A-E-P11": "medium", // Choose the measurement plane that isolates setover.
  "429A-E-P12": "medium", // Relate feed interruption to a local surface defect.
  "429A-E-P13": "easy",   // Recall which feed setting controls ridge spacing.
  "429A-E-P14": "medium", // Link distortion after release to clamping contact.
  "429A-E-P15": "medium", // Transfer an established eccentric centre to the turning axis.
  "429A-E-P16": "medium", // Apply a clearance correction to a taper seating problem.
  "429A-E-P17": "medium", // Interpret asymmetric engagement during radial infeed.
  "429A-E-P18": "hard",   // Combine interrupted-cut limits with the controlling surface diameter.
  "429A-E-P19": "medium", // Transfer an axial datum despite length variation.
  "429A-E-P20": "medium", // Choose the operation that corrects bore drift.
  "429A-E-P21": "easy",   // Identify the correction for an explicitly measured skew.
  "429A-E-P22": "medium", // Use the contact location to isolate a seating interference.
  "429A-E-P23": "hard",   // Preserve a locating wall while positioning an overlapping radial plunge.
  "429A-E-P24": "medium", // Determine the direction of correction from the finished datum.

  // F · Milling, work location and indexing
  "429A-F-P01": "medium", // Apply a single table-feed equation.
  "429A-F-P02": "medium", // Choose an operation that re-establishes hole location.
  "429A-F-P03": "easy",   // Identify the specified concentric datum.
  "429A-F-P04": "easy",   // Identify the directly controlled thickness.
  "429A-F-P05": "medium", // Interpret a tram sweep to choose the correction plane.
  "429A-F-P06": "hard",   // Reconcile centre-distance variation and angular location.
  "429A-F-P07": "medium", // Interpret a paired indicator movement during clamping.
  "429A-F-P08": "medium", // Position supports to prevent clamp-induced bending.
  "429A-F-P09": "medium", // Apply the short-span principle to an arbor setup.
  "429A-F-P10": "medium", // Choose a feasible withdrawal path for an undercut.
  "429A-F-P11": "easy",   // Identify the specified bore datum.
  "429A-F-P12": "medium", // Select a check for angular movement after locking.
  "429A-F-P13": "medium", // Apply the consistent final-approach rule after reversal.
  "429A-F-P14": "hard",   // Evaluate cutting reach and neck clearance through an undercut.
  "429A-F-P15": "easy",   // Identify the cutter feature that provides chip space.
  "429A-F-P16": "medium", // Choose a measurement that isolates an axial seating error.
  "429A-F-P17": "medium", // Interpret orthogonal traverses to locate misalignment.
  "429A-F-P18": "medium", // Connect unequal stock removal to cutter location.
  "429A-F-P19": "medium", // Relate a radius limit to a feasible finishing cutter.
  "429A-F-P20": "medium", // Apply backlash recovery to an overshot index.
  "429A-F-P21": "easy",   // Recognize the permitted clearance remedy for a known obstruction.
  "429A-F-P22": "hard",   // Coordinate the pivot datum, rotation axis and spindle reference.
  "429A-F-P23": "hard",   // Use the depth trend and repeat-pass evidence to distinguish two causes.
  "429A-F-P24": "hard",   // Combine cutter geometry and pass endpoints under a straight-feed constraint.

  // G · Grinding and honing
  "429A-G-P01": "hard",   // Provide continuous support and secure a nonmagnetic strip on a magnetic chuck.
  "429A-G-P02": "medium", // Interpret centre contact to protect the established axis.
  "429A-G-P03": "medium", // Apply one diameter-to-radial-stock formula.
  "429A-G-P04": "medium", // Translate a wheel wear pattern into a grade change.
  "429A-G-P05": "medium", // Apply the stiffness principle within the stated reach.
  "429A-G-P06": "medium", // Direct local honing from the measured taper.
  "429A-G-P07": "medium", // Explain continued cutting from an observed spark-out trend.
  "429A-G-P08": "medium", // Transfer a bore datum to the grinding setup.
  "429A-G-P09": "medium", // Link measured slide movement to a banded surface defect.

  // H · CNC setup, programming and recovery
  "429A-H-P01": "medium", // Select a work-coordinate check after fixture relocation.
  "429A-H-P02": "medium", // Find travel from the absolute difference between signed coordinates.
  "429A-H-P03": "medium", // Apply the angular datum to a centred part.
  "429A-H-P04": "medium", // Place contour transitions on a permitted segment.
  "429A-H-P05": "hard",   // Track the endpoint through retraction to choose the next incremental displacement.
  "429A-H-P06": "medium", // Update and verify a model relationship after revision.
  "429A-H-P07": "hard",   // Distinguish width from axial displacement and isolate the affected tool.
  "429A-H-P08": "hard",   // Compare a time trend, end measurements and another tool to isolate drift.
  "429A-H-P09": "medium", // Match contour error to a missing compensation mode.
  "429A-H-P10": "medium", // Relate local load changes to chip buildup.
  "429A-H-P11": "easy",   // Recognize the missing assembly geometry in a simulation.
  "429A-H-P12": "medium", // Relate contact marks to clamping distortion.
  "429A-H-P13": "hard",   // Assess full tool clearance against evolving stock and bottom geometry.
  "429A-H-P14": "easy",   // Identify the CAM strategy for residual stock.
  "429A-H-P15": "medium", // Match holder compliance to unsynchronized reversal.
  "429A-H-P16": "medium", // Determine which workholding conditions need rechecking after support loss.
  "429A-H-P17": "medium", // Translate a second-setup gripping need into an intermediate specification.
  "429A-H-P18": "hard",   // Reconcile the interrupted hole condition with tool and control restart state.
  "429A-H-P19": "easy",   // Identify the distinguishing cutter profile.
  "429A-H-P20": "medium", // Connect a simulated profile error to the path tolerance.
  "429A-H-P21": "hard",   // Separate errors along and between passes and account for changing slope.
  "429A-H-P22": "easy",   // Recognize the specified temperature condition for acceptance.
  "429A-H-P23": "medium", // Apply the machine reference after a holder change.
} as const satisfies Readonly<Record<`429A-${string}-P${number}`, "easy" | "medium" | "hard">>;

// An explanation can acquire worked steps without becoming a calculation.
export const machinistCalculationIds: ReadonlySet<string> = new Set([
  "429A-A-P06", "429A-D-P02", "429A-E-P01", "429A-F-P01", "429A-G-P03", "429A-H-P02",
] satisfies (keyof typeof machinistPracticeDifficulty)[]);
