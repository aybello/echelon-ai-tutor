import type { Module } from './module';

// Keep answers and reserved assessment prompts server-side.
export const localCollection: Record<string, Module> = {
  AR: {
    lesson: {
      area: "local",
      title: "Arkansas collection crews and repeat stoppages",
      summary: "Check whether your employer requests a voluntary collection credential from the Arkansas Water Environment Association (AWEA). Compare repeat stoppages across routes and identify when to ask about state treatment licensing.",
      objectives: [
        "Separate a voluntary collection credential from state treatment licensing",
        "Compare service problems across unequal routes",
        "Separate repeat calls from repeat failures",
      ],
      lesson: [
        "An Arkansas utility may request a voluntary collection credential from AWEA. Get the exact requirement from the employer and confirm current availability, class and exam materials with AWEA. A voluntary certificate does not replace any state license required for treatment work.",
        "For mixed assignments, Arkansas rule 8 CAR § 22-103 distinguishes responsible charge involving individual operating judgment from general administrative supervision alone. A pumping station can fall within the treatment plant definition when it uses the specified chemical or biological processes and meets the discharge or municipal land application condition. Send DEQ a description of the process, discharge route and your actual responsibilities before assuming the name of the station settles the question.",
        "Consider a main serving several restaurants. Five properties call during one backup. Dispatch opens five tickets, but the crew finds a single obstruction. Retain each complaint and link it to the common incident. Record the pipe segment, material recovered, date, affected properties and evidence that service returned. A later obstruction after documented restoration belongs in a new incident record.",
        "To compare routes, count confirmed incidents over the same months and divide by the sewer miles maintained on each route. Examine the highest rates alongside potential harm to customers. A short route can appear unusually bad after one event. Before changing the cleaning schedule, check earlier years and review what crews found at each location.",
      ],
      topics: [
        { heading: "Check the requested credential", points: [
          "Ask the hiring utility what it accepts. Confirm the current application and study outline directly with AWEA before choosing a class.",
          "For a mixed role, document the facility process, where the wastewater goes and who makes operating decisions. Check state treatment licensing with Arkansas DEQ.",
        ] },
        { heading: "Count events consistently", points: [
          "Keep individual customer reports. Link reports from one unresolved obstruction to one incident number.",
          "Start a new incident if the line was restored and later blocked again. Review several years of data and the consequences of a backup before revising a route.",
        ] },
      ],
      formulas: [{ name: "Stoppage rate", formula: "Confirmed incidents ÷ miles maintained",
        note: "Compare equal periods. A single event can produce a large rate on a short route." }],
      table: {
        title: "Example dispatch log for one pipe",
        columns: ["Time", "Observation", "Incident record"],
        rows: [
          ["08:10", "First backup reported", "Open incident A"],
          ["08:17", "Two more calls about the same blockage", "Link both to A"],
          ["09:35", "Crew confirms flow restored", "Record restoration and close A"],
          ["16:20", "Crew verifies a new obstruction", "Open incident B"],
        ],
      },
      keyFacts: [
        { label: "Program", value: "Confirm the requested voluntary credential with AWEA and the employer" },
        { label: "Measure", value: "Confirmed incidents per mile over a common period" },
      ],
      workedExample: "Two routes each had six stoppages last year. Step 1: Divide six by three miles on Pine and six by twelve miles on Oak. Step 2: Pine had 2 per mile and Oak had 0.5. Review Pine’s incident history first if consequences are comparable.",
      takeaway: "Keep the customer impact visible while counting each underlying event once.",
      mistakes: [
        "Treating several complaints as several blockages",
        "Comparing one quarter of data with a full year",
      ],
    },
    cards: [
      ["Where should you verify a requested AWEA collection credential?", "With the Arkansas Water Environment Association for current program details and the utility for job requirements."],
      ["What distinguishes an operator from a purely administrative supervisor under Arkansas treatment rules?", "Responsible charge and individual judgment affecting plant operation."],
      ["What does a linked complaint record preserve?", "The impact on individual customers during a common incident."],
      ["What separates two stoppages in the same reach?", "Documented return of service followed by another obstruction."],
      ["How can routes of different lengths be compared?", "Use confirmed events per mile over the same period."],
      ["What can distort a short route’s annual rate?", "One incident can greatly change the rate when mileage is low."],
    ],
    practice: [
      [
        "An Arkansas utility supervisor only approves leave and maintains payroll. What additional evidence would support identifying that person as an operator under the state treatment plant rule?",
        "Responsible charge involving decisions that affect plant operation", "The number of people reporting to the supervisor", "Authority to approve overtime for all departments", "A signed inventory of the collection crew’s equipment",
        "Under 8 CAR § 22-103, administrative supervision alone is insufficient. Check actual operating authority and the judgment exercised.", "e",
      ],
      [
        "An Arkansas position lists a desired AWEA class. Who can clarify whether the hiring utility accepts a lower class initially?",
        "The utility’s hiring manager", "The treatment license examiner", "The state drinking water board", "The sewer equipment supplier",
        "The utility can clarify the hiring requirement. Verify the available credentials and application process separately with AWEA.", "e",
      ],
      [
        "Four reports trace to one obstruction on Elm and two more to a separate obstruction on Main. How many confirmed events belong in the stoppage count?",
        "2 events", "6 events", "4 events", "3 events",
        "There are two independently confirmed obstructions. Keep the six reports linked to them.", "m",
      ],
      [
        "A route has nine distinct stoppages in 12 miles over a year. What is its annual rate per mile?",
        "0.75 events/mile", "1.33 events/mile", "3.00 events/mile", "0.08 events/mile",
        "Divide nine incidents by twelve maintained miles for the year.", "m", "9/12",
      ],
      [
        "Grease returns three weeks after documented cleaning. Which record most directly supports reviewing the service interval?",
        "Dated cleaning records and findings", "A count of businesses in the whole district", "The original cost of the cleaning truck", "The latest map of the property boundaries",
        "Dated findings show how quickly the obstruction material returns in that reach.", "m",
      ],
      [
        "A short line shows one event in one month. A supervisor proposes replacing it on that evidence. What further evidence would best support a capital decision?",
        "Condition imagery and multiyear failure history", "Calls logged during the original response", "The length of the most recent work order", "The replacement cost of the inspection camera",
        "A short observation window can exaggerate the annual rate. Structural findings and repeat failures support a stronger decision.", "h",
      ],
    ],
    mock: [
      [
        "An Arkansas training flyer cites an association’s program approval as proof of a particular national exam edition. What should a reviewer request?",
        "A provider statement naming the exam edition", "The year the association began the program", "The operator’s treatment renewal record", "The membership list of the training committee",
        "Review of a program does not identify the specific examination or its edition.", "m",
      ],
      [
        "A second complaint arrives before flow is restored at a confirmed blockage. It concerns the same obstruction. What should dispatch do?",
        "Link it to the open incident", "Count a new failure against the reach", "Replace the original customer record", "Mark the reach as a repeat after repair",
        "A second affected customer adds impact information while the same incident remains open.", "m",
      ],
      [
        "North had eight stoppages in 16 miles. South had five in five miles over the same period. Which conclusion follows?",
        "South had twice the rate per mile", "North had twice the rate per mile", "South had three times the rate per mile", "Both routes had the same rate per mile",
        "North had 0.5 per mile and South had 1 per mile. Comparing totals alone reverses the ranking.", "h",
      ],
      [
        "A low-frequency blockage could interrupt service to a hospital. What should enter the cleaning priority decision alongside frequency?",
        "Consequences of losing service", "Age of the assigned service van", "Alphabetical order of street names", "Date the map was last printed",
        "A rare failure can warrant priority when a critical customer would be severely affected.", "m",
      ],
    ],
    sources: [
      { title: "US EPA · CMOM § 2.3.3, sewer cleaning and stoppages per mile", url: "https://www.epa.gov/sites/default/files/2015-10/documents/cmom_guide_for_collection_systems.pdf" },
      { title: "Arkansas DEQ · Operator and treatment plant definitions, 8 CAR § 22-103", url: "https://adeq.state.ar.us/regs/files/car/8CARpt.22.pdf" },
      { title: "AWEA · Check current collection certification information", url: "https://awea-ar.org/certification/" },
      { title: "Arkansas DEQ · Wastewater treatment plant operator licensing", url: "https://adeq.state.ar.us/water/wwl/" },
    ],
  },
  DE: {
    lesson: {
      area: "local",
      title: "Delaware coastal sewers and the tide clock",
      summary: "Use this chapter for coastal sewer investigation. Delaware’s treatment facility licensing program is documented. A separate statewide collection exam is unconfirmed.",
      objectives: [
        "Separate treatment licensing from network duties",
        "Align flow observations with tide records",
        "Distinguish repeat patterns from causes",
      ],
      lesson: [
        "Delaware’s Department of Natural Resources and Environmental Control (DNREC) describes licensing for wastewater treatment facilities. The four levels in its rules do not establish four collection grades. A separate statewide collection examination remains unconfirmed. If an assignment spans a pumping station and a plant, give the employer a list of actual duties and confirm which require a facility license. This lesson develops general sewer investigation skills. For DNREC’s wastewater facility route, applicants pass the relevant exam before submitting a license application. Record the exam result and actual license issuance separately.",
        "In a coastal district, operators notice two high flow periods on several dry days. Retrieve local tide observations, nearby station logs and flow readings for the same dates. Check time zones and daylight saving settings before lining up the records. Compare daily peaks with the moving tide times and with fixed schedules such as commercial discharges.",
        "A recurring lag behind the local tide is a reason to investigate hydraulic connections. High downstream water may also slow the sewer and raise its depth without increasing discharge. Compare depth with velocity or independent pumped volume. Record the association, equipment checks and alternative explanations before assigning a repair location.",
      ],
      topics: [
        { heading: "Confirm the assigned work", points: [
          "Take a duty list to the employer and DNREC. Ask which plant duties require a license and what the employer expects for pump station work.",
          "For the treatment facility route, keep the passing exam result and subsequent license application separate.",
        ] },
        { heading: "Test the tide hypothesis", points: [
          "Align clocks using the UTC offset on the date measured. Compare several dry days as the local tide peak shifts.",
          "A moving flow peak can justify investigation. Check commercial schedules, downstream water levels and meter quality before attributing the signal to a leak.",
        ] },
      ],
      formulas: [{ name: "Peak lag", formula: "Flow peak time − tide peak time",
        note: "Use complete dates on a common clock, especially across midnight." }],
      table: {
        title: "Example on a date when local time is UTC−4",
        columns: ["Event", "UTC", "Local time"],
        rows: [
          ["Tide peak", "12:15", "08:15"],
          ["Flow peak", "13:00", "09:00"],
          ["Elapsed time", "45 min", "45 min"],
        ],
      },
      keyFacts: [
        { label: "Licensing source", value: "DNREC and 7 DE Admin. Code 7204" },
        { label: "Diagnostic check", value: "Compare local tide and flow on a common time base" },
      ],
      workedExample: "A tide peak is logged at 08:15 local time. A flow peak occurs at 13:00 UTC when local time is UTC minus four hours. Step 1: Convert the flow time to 09:00 local. Step 2: The observed lag is 45 minutes. Repeat the comparison across several cycles.",
      takeaway: "A clock error or a change in downstream water level can imitate an inflow problem.",
      mistakes: [
        "Combining local and UTC timestamps",
        "Assuming a higher water level means higher discharge",
      ],
    },
    cards: [
      ["What does Delaware regulation 7204 address?", "Licensing of operators of wastewater facilities."],
      ["What does a treatment license level tell a collection worker?", "It identifies a facility license level. Verify sewer assignment requirements separately."],
      ["What is a tidal lag?", "Time between a local tide event and a corresponding sewer response."],
      ["Why compare several rain-free days?", "They help separate tidal patterns from rainfall response."],
      ["What does backwater do to a reach?", "Downstream conditions can raise depth and reduce velocity."],
      ["Which records help identify scheduled contributions?", "Timed industrial discharge logs and station operating histories."],
    ],
    practice: [
      [
        "A Delaware training chart relabels the four facility license levels as sewer maintenance grades. Which source should support that change?",
        "A collection program’s grade list", "An application for a DNREC facility license", "A treatment facility staffing schedule", "A wastewater plant process diagram",
        "A separate collection ladder needs explicit program evidence. The facility rules describe a different scope.", "e",
      ],
      [
        "A DNREC facility applicant passes the license exam. What remains in the published application sequence?",
        "Submit the license application", "Register the collection service area", "Select a sewer maintenance grade", "Issue the plant operating permit",
        "DNREC distinguishes examination passage from the subsequent facility license application.", "e",
      ],
      [
        "An analyst compares UTC flow data with local tide readings. Which check should precede a lag calculation?",
        "Verify the date’s UTC offset", "Round the tide data to the nearest hour", "Remove the lowest readings from each day", "Average the two highest daily flow values",
        "The applicable time offset can change seasonally. Align clocks before measuring lag.", "m",
      ],
      [
        "High tide occurs at 10:40 and peak flow at 11:55 on the same local clock. What is the lag in minutes?",
        "75 minutes", "115 minutes", "55 minutes", "85 minutes",
        "Twenty minutes remain to 11:00 and another 55 pass before the peak.", "m", "20+55",
      ],
      [
        "Water depth rises at an outfall reach while velocity falls and independent discharge stays steady. What explanation fits best?",
        "Downstream backwater", "A larger sanitary discharge", "An added upstream pump flow", "More groundwater entering the pipe",
        "A downstream restriction can elevate depth while slowing the water enough to keep discharge steady.", "m",
      ],
      [
        "Peaks recur at 06:00 as the local high tide shifts later each day. Which record best tests a competing explanation?",
        "Start times for a nearby factory’s wash cycle", "The highest tide recorded in the previous year", "The original sewer construction drawings", "The last calibration date of a rain gauge",
        "A fixed industrial schedule could generate flow peaks at a fixed clock time.", "h",
      ],
    ],
    mock: [
      [
        "A Delaware utility adds treatment control duties to a sewer position. Which reference should guide the new licensing review?",
        "DNREC facility licensing rules and duty details", "The original collection job title and pay step", "The pump supplier’s operator training catalog", "The coastal district’s annual flow report",
        "The nature of the treatment work determines which facility licensing questions to take to DNREC.", "m",
      ],
      [
        "A flow logger reads 14:30 UTC. The tide table is local at UTC minus five hours. What time belongs on the local plot?",
        "09:30", "19:30", "10:30", "08:30",
        "Subtract five hours from the recorded UTC time to match the tide table.", "e",
      ],
      [
        "A meter consistently peaks after high tide. Which finding would most strengthen the case for a specific entry location?",
        "Leakage at a joint during each peak", "A second plot made from the same meter readings", "A single storm coinciding with a high tide", "A higher pipe diameter near the shore",
        "Direct observations at a defect add location evidence to a timing association.", "h",
      ],
      [
        "Two tide comparisons give very different lags. One coincided with prolonged rain. How should the analyst handle that cycle?",
        "Flag it and compare more dry cycles", "Average both lags as a design constant", "Move the tide timestamp to match flow", "Discard the dry cycle as unrepresentative",
        "Rain adds another source of variation. Preserve the event while examining comparable dry periods.", "m",
      ],
    ],
    sources: [
      { title: "7 DE Admin. Code 7204, Regulations for Licensing Operators of Wastewater Facilities", url: "https://regulations.delaware.gov/AdminCode/title7/7204" },
      { title: "DNREC, Wastewater Operator Certification", url: "https://dnrec.delaware.gov/water/commercial-government/wastewater-facilities/operators/" },
    ],
  },
  FL: {
    lesson: {
      area: "local",
      title: "Florida collection supervision and storm work orders",
      summary: "FW&PCOA has described voluntary collection certification in past course notices. Check its current requirements before applying. Practice Florida storm response, spill reporting and crew scheduling.",
      objectives: [
        "Distinguish storm assistance requests from spill notifications",
        "Prioritize competing calls",
        "Plan coverage in crew-hours",
      ],
      lesson: [
        "An October 2025 short school notice from the Florida Water and Pollution Control Operators Association (FW&PCOA) described a voluntary collection sequence from Level 3 through Level 2 to Level 1. Confirm the current sequence, prerequisites and application with the association. The Florida Department of Environmental Protection (DEP) separately licenses domestic wastewater treatment plant operators.",
        "A hurricane can interrupt lift station power just as heavy rain increases incoming flow. Before hurricane season, review mutual aid agreements, response contacts and backup power coverage. After a storm passes, authorized utility staff can use WATER Tracker to report facility status and request assistance. Florida’s Water-Wastewater Agency Response Network (FlaWARN) coordinates mutual aid between utilities.",
        "A spill needs its own response. Follow the utility’s emergency plan and permit immediately. Under DEP guidance, an owner or operator reports an unauthorized discharge to the DEP district office or delegated local program. A spill over 1,000 gallons or a possible threat to public health or the environment also requires State Watch Office notification. For example, a 300-gallon release threatening a public beach triggers both routes. Record the time, location, estimated volume, affected area and response. A WATER Tracker update cannot replace those notifications.",
        "After intense rainfall a supervisor may have more open calls than crews. Use the utility’s emergency plan to escalate reported releases and immediate service threats. Separate active alarms from routine inspections. Identify the affected station, last confirmed condition and consequence of delay. Send updates to dispatch so a second report of the same event reaches the assigned team.",
        "For routine work that can proceed, budget the time each complete crew is available. Subtract travel, required briefings and reserved coverage before promising a completion time. A job needing two crews simultaneously can exceed available capacity even when the total hours look adequate. Give the next supervisor a named owner, next check time and unresolved conditions for each open priority.",
      ],
      topics: [
        { heading: "Check your training route", points: [
          "Verify collection prerequisites directly with FW&PCOA. A past course notice describes the program at that time.",
          "Ask Florida DEP about any separate domestic wastewater treatment duties. A collection course completion record is distinct from a treatment license.",
        ] },
        { heading: "Separate assistance and notification", points: [
          "After a storm, WATER Tracker records utility status and resource needs. FlaWARN helps utilities coordinate mutual aid.",
          "Notify the DEP district office or delegated local program of an unauthorized discharge. For a spill over 1,000 gallons or a possible threat to people or the environment, also notify the State Watch Office.",
          "Follow the emergency plan and permit promptly. Record who received each report and track required written follow-up.",
        ] },
        { heading: "Protect response capacity", points: [
          "Follow the emergency plan for active releases and immediate service threats. Assign a named owner and next check time to each open priority.",
          "Reserve qualified response coverage before assigning routine work. A job requiring both crews together must fit their overlapping window.",
        ] },
      ],
      formulas: [{ name: "Routine capacity", formula: "Total available crew-hours − committed crew-hours",
        note: "Count a complete crew as one unit. Deduct travel, briefings and emergency reserves once." }],
      table: {
        title: "Example after reserving four crew-hours",
        columns: ["Crew", "Six-hour shift", "Available for routine work"],
        rows: [
          ["A", "08:00–14:00", "08:00–12:00"],
          ["B", "08:00–14:00", "10:00–14:00"],
          ["Both together", "Eight routine crew-hours in total", "10:00–12:00 only"],
        ],
      },
      keyFacts: [
        { label: "Collection program", value: "Confirm current voluntary certification requirements with FW&PCOA." },
        { label: "Storm assistance", value: "WATER Tracker records status and assistance requests. Spill notifications are separate." },
        { label: "Work planning", value: "One crew-hour is one crew available for one hour" },
      ],
      workedExample: "The two crews in the table reserve four crew-hours for storm response. Can they perform a three-hour inspection together? Step 1: Two six-hour shifts provide 12 crew-hours. Step 2: Subtract the four reserved hours. The eight routine crew-hours exceed the six the job requires. Step 3: The crews overlap only from 10:00 to 12:00. Reschedule the inspection to protect storm coverage.",
      takeaway: "A useful assignment specifies responsibility, urgency and a time to verify progress.",
      mistakes: [
        "Confusing crew-hours with person-hours",
        "Closing an alarm solely because the display cleared",
      ],
    },
    cards: [
      ["How can Florida utilities report status and request assistance after a storm?", "Use WATER Tracker for facility status and resource needs."],
      ["What does FlaWARN coordinate?", "Mutual aid among water and wastewater utilities."],
      ["What agency licenses Florida domestic wastewater treatment operators?", "Florida Department of Environmental Protection."],
      ["What is one crew-hour?", "One complete crew available for one hour."],
      ["What makes a storm handoff actionable?", "A location, owner, current condition and next check time."],
      ["Why reserve part of a shift?", "To preserve capacity for urgent reports and changing conditions."],
    ],
    practice: [
      [
        "A hurricane has passed and a Florida utility needs help restoring lift station service. Which system lets it record its operating status and request assistance?",
        "WATER Tracker", "DEP’s sanitary sewer spill reporting tool", "The operator licensing portal", "The State Watch Office spill hotline",
        "WATER Tracker records utility status and requests for support after a storm. A spill requires separate reporting under the emergency plan and permit.", "e",
      ],
      [
        "A trainee earns an association collection credential and applies for domestic treatment duties. Which program should verify the plant requirements?",
        "Florida DEP operator certification", "The local collection dispatch office", "The association’s sewer cleaning class", "The county stormwater billing office",
        "DEP oversees domestic wastewater treatment licensing, a separate credential from association collection certification.", "e",
      ],
      [
        "Three complete crews have five hours each. Six crew-hours are set aside for storm coverage. What remains for routine work?",
        "9 crew-hours", "11 crew-hours", "15 crew-hours", "3 crew-hours",
        "Multiply three by five and deduct six reserved crew-hours.", "m", "3*5-6",
      ],
      [
        "A station alarm is active near a nursing home while a scheduled survey is waiting. Which information most improves priority setting?",
        "Current storage margin and affected services", "Total cost of the scheduled survey", "Mileage logged by the nearest crew", "Length of the original inspection request",
        "The remaining margin and consequences of delay help dispatch assess the threat using its emergency plan.", "m",
      ],
      [
        "A second caller reports the same street release while a team is responding. What should dispatch do with new location details?",
        "Add them to the incident and alert the team", "Transfer ownership to the second caller", "Replace the first report with the new account", "Wait for the final report before logging details",
        "The incident record should retain both reports and route new evidence promptly to responders.", "m",
      ],
      [
        "A survey needs two crews together for 90 minutes. One is free 07:30–10:15 and the other 09:00–12:00. Using 60 minutes per hour, how many additional minutes of shared availability are needed?",
        "15 minutes", "30 minutes", "75 minutes", "45 minutes",
        "Both crews are free from 09:00 to 10:15, or 75 minutes. The survey needs another 15 minutes with both crews present.", "h", "90-((10-9)*60+15)",
      ],
    ],
    mock: [
      [
        "A Florida utility reports a 600-gallon sanitary sewer spill threatening a creek to its DEP district office. Which additional notification does DEP guidance require because of the potential environmental impact?",
        "The State Watch Office", "The operator certification program", "The association training office", "The FlaWARN mutual aid coordinator",
        "A possible environmental or public health threat triggers State Watch Office notification even when the release is under 1,000 gallons.", "m",
      ],
      [
        "A station alert disappears before verification. Which handoff gives the incoming supervisor a clear assignment?",
        "Station 4 alert cleared. Lee to check by 15:00", "Station 4 closed when the alarm screen cleared", "Several alerts, next shift to investigate later", "Storm work in progress, details on radio",
        "The named station, observed status, owner and deadline make follow-up explicit.", "m",
      ],
      [
        "A four-person crew has seven hours left and must remain together. How many crew-hours can it supply?",
        "7 crew-hours", "28 crew-hours", "4 crew-hours", "11 crew-hours",
        "The four people work as one unit for seven hours. They supply 28 person-hours.", "m", "1*7",
      ],
      [
        "Two priority incidents require the same qualified crew at once. What is the strongest supervisory response?",
        "Escalate the conflict and request qualified backup", "Assign both calls the same promised arrival time", "Split the crew below its required staffing level", "Delay recording one incident until the crew returns",
        "Escalation makes the resource gap visible and allows qualified backup to be arranged under the response plan.", "h",
      ],
    ],
    sources: [
      { title: "Florida DEP · Hurricane preparedness for domestic wastewater facilities", url: "https://floridadep.gov/sites/default/files/Hurricane%20Prep%20for%20DW%20Facilities%20Pamphlet-Final.pdf" },
      { title: "Florida DEP · Wastewater incident reporting", url: "https://floridadep.gov/water/water-compliance-assurance/content/wastewater-incident-reporting" },
      { title: "FlaWARN · Utility mutual aid", url: "https://flawarn.pwd.aa.ufl.edu/" },
      { title: "Florida DEP domestic wastewater licensing", url: "https://floridadep.gov/water/certification-restoration/content/water-and-domestic-wastewater-operator-certification" },
    ],
  },
  HI: {
    lesson: {
      area: "local",
      title: "Hawaiʻi coastal districts and conductivity trends",
      summary: "Hawaiʻi lists collection coursework for treatment personnel. A separate statewide collection exam is unconfirmed. Practice comparing conductivity across coastal branches.",
      objectives: [
        "Document education credit accurately",
        "Compare conductivity across sewer branches",
        "Locate changes using paired observations",
      ],
      lesson: [
        "Hawaiʻi’s Board of Certification lists collection system courses among education options for wastewater treatment personnel. Keep the completion record, provider and course description together. Ask the board how the course applies to your treatment record. A separate statewide sewer collection examination remains unconfirmed. A county employer may have its own qualifications for network duties.",
        "A coastal station reports unusually high conductivity. Dissolved ions help water conduct electricity, so saltwater can raise this reading. Industrial discharges can produce a similar signal. Compare results reported in the same units and referenced to the same temperature. Review instrument checks and compare the station’s recent readings with its ordinary range at that hour. When comparing values, one millisiemens per centimeter equals 1,000 microsiemens per centimeter. Convert the units before calculating differences.",
        "To narrow the search, examine available monitoring records from branches entering the station. Pair observations from comparable periods, accounting for travel time. A rise in one branch that consistently precedes the station change can direct follow-up. Compare that branch with tide records and permitted industrial schedules. Neither a single high reading nor proximity to shore identifies the source or establishes a permit violation.",
      ],
      topics: [
        { heading: "Verify training credit", points: [
          "Keep the completion record, outline and provider name for the Board of Certification. Verify how the course counts for the credential you hold.",
          "Ask the county which qualifications apply to a sewer maintenance position.",
        ] },
        { heading: "Check comparability before mapping a spike", points: [
          "Check meter calibration, temperature compensation and units. Align upstream readings with estimated travel time to the station.",
          "Compare the rise with tide cycles and industrial discharge records. Conductivity measures the combined effect of dissolved ions and cannot identify their source on its own.",
        ] },
      ],
      formulas: [{ name: "Conductivity conversion", formula: "µS/cm = mS/cm × 1,000",
        note: "Use the same temperature reference for both readings." }],
      table: {
        title: "Two branches at the same reference temperature",
        columns: ["Branch", "Reading", "Change from 1,600 µS/cm"],
        rows: [
          ["Harbor", "2.4 mS/cm", "+800 µS/cm"],
          ["Inland", "1,650 µS/cm", "+50 µS/cm"],
          ["Next check", "Review Harbor first", "Compare discharge and tide times"],
        ],
      },
      keyFacts: [
        { label: "Board scope", value: "Wastewater treatment plant personnel" },
        { label: "Conductivity", value: "A measure of how readily water carries electric current" },
      ],
      workedExample: "A branch reads 2.4 mS/cm and its usual value is 1,600 µS/cm. Step 1: Convert 2.4 mS/cm to 2,400 µS/cm using 1,000 µS per mS. Step 2: The increase is 800 µS/cm. Compare nearby branches on the same basis.",
      takeaway: "Use conductivity to narrow the search and independent evidence to identify the source.",
      mistakes: [
        "Comparing different units directly",
        "Attributing every elevated reading to seawater",
      ],
    },
    cards: [
      ["What should accompany a course completion record?", "Provider details and a description of the course."],
      ["Which personnel are covered by Hawaiʻi’s treatment board rules?", "Wastewater treatment plant personnel."],
      ["What helps water carry electrical current?", "Dissolved ions."],
      ["How many µS/cm equal 1 mS/cm?", "1,000 µS/cm."],
      ["Why allow for travel time between meters?", "The same water reaches downstream instruments later."],
      ["What can mimic the conductivity effect of seawater?", "A dissolved salt discharge from an industrial process."],
    ],
    practice: [
      [
        "A Hawaiʻi treatment operator wants education credit for a collection course. Which record best supports the review?",
        "Course outline and completion record", "The sewer crew’s weekly route map", "A receipt for an inspection camera", "The operator’s station access card",
        "The board can evaluate documented course content and completion against treatment education rules.", "e",
      ],
      [
        "A county lists a sewer maintenance qualification. What should an applicant confirm before using a treatment board course as proof?",
        "The county’s accepted training and credentials", "The nearest plant’s average influent flow", "The board’s mailing address for renewals", "The number of stations on the route",
        "Local job requirements need confirmation from the employer. The treatment education list has a different purpose.", "e",
      ],
      [
        "Two branches are monitored at the same reference temperature. Which property most directly raises electrical conductivity?",
        "A greater concentration of dissolved ions", "A larger number of floating plastic pieces", "An increase in the diameter of the pipe", "A thicker layer of insoluble grease",
        "Charged dissolved particles carry current through water.", "e",
      ],
      [
        "A meter displays 3.1 mS/cm. How should that reading appear in a log using µS/cm?",
        "3,100 µS/cm", "310 µS/cm", "31 µS/cm", "0.0031 µS/cm",
        "Multiply millisiemens per centimeter by 1,000 to obtain microsiemens per centimeter.", "m", "3.1*1000",
      ],
      [
        "Two instruments report different conductivity trends. One compensates for temperature and the other reports raw readings. What should the analyst compare next?",
        "Values at one reference temperature", "The two daily maximum values as recorded", "The two instrument purchase prices", "Results grouped by sewer pipe diameter",
        "Temperature affects conductivity. Comparing results on the same temperature basis reduces that bias.", "m",
      ],
      [
        "Branch A spikes at 08:20 and travel time to the station is about 35 minutes. Which station reading best tests whether the signal traveled downstream?",
        "08:55", "07:45", "08:20", "09:35",
        "Add the expected travel time to the upstream observation. Repeated matching patterns strengthen the inference.", "m",
      ],
    ],
    mock: [
      [
        "A course catalog lists collection operation under treatment education. Which conclusion still needs separate evidence?",
        "A statewide collection license with defined grades", "The course topic includes sewer network operation", "The listing comes from a treatment education program", "The board recognizes collection-related learning",
        "Course listings alone do not establish a separate examination or licensing ladder.", "m",
      ],
      [
        "A branch rises from 900 to 1350 µS/cm. What is the percent increase from baseline?",
        "50%", "33%", "67%", "150%",
        "Divide the increase of 450 by the original 900 and multiply by 100.", "m", "(1350-900)/900*100",
      ],
      [
        "Elevated conductivity tracks a production shift through several different tide stages. Which comparison would best test the industrial hypothesis?",
        "Discharge logs for operating and idle shifts", "A map showing the nearest shoreline distance", "Tide height from a single unusually high cycle", "The station’s original design capacity report",
        "Comparing work and idle periods helps isolate the industrial schedule from changing tides.", "h",
      ],
      [
        "An abrupt increase appears at a single sensor just after replacement. Independent readings remain typical. Which evidence merits review first?",
        "New sensor setup and calibration", "The annual number of industrial customers", "The coastal elevation of the entire service area", "The pipe age in the most distant subbasin",
        "The timing and disagreement with independent measurements suggest an instrument issue worth checking first.", "h",
      ],
    ],
    sources: [
      { title: "HAR Title 11, Chapter 61, Mandatory Certification of Wastewater Treatment Personnel in Wastewater Treatment Plants", url: "https://health.hawaii.gov/opppd/files/2015/06/11-611.pdf" },
      { title: "Board of Certification, Wastewater Branch", url: "https://health.hawaii.gov/wastewater/home/boc/" },
    ],
  },
  ID: {
    lesson: {
      area: "local",
      title: "Idaho experience records and pump duty logs",
      summary: "Check the Idaho collections license that fits your system. Keep a supervised work log separate from elapsed-time meters on the pumps.",
      objectives: [
        "Distinguish the Idaho collections license types",
        "Check experience and education separately",
        "Interpret pump-hour counters",
      ],
      lesson: [
        "Idaho’s Wastewater Collections Operator licenses include Operator-in-Training, Class I Restricted and Classes I through IV. The Very Small Wastewater Systems option covers a defined combination of collection and treatment functions. It has its own criteria. Check the system description before choosing that option.",
        "An operator in training works under direct supervision by an appropriately licensed operator. The Class I Restricted route calls for 260 hours of relevant on-site operating experience during twelve consecutive months with a system and 16 hours of relevant continuing education. Its restriction applies to a specific system. A log should identify the system, dates, duties and supervisor so a reviewer can distinguish qualifying time from other work. The regular Class I route lists 1,600 relevant on-site operating hours or successful completion of a board-approved Class I apprenticeship. Check all examination and application requirements separately.",
        "At a duplex station, a trainee reviews the elapsed-time meters for two pumps. Subtract each starting reading from its ending reading after checking for resets. Compare the individual changes to see how the pumps shared duty. Simultaneous operation can produce more combined pump-hours than elapsed clock hours. Equipment records support a work narrative, but they do not measure the trainee’s attendance.",
      ],
      topics: [
        { heading: "Build a qualifying record", points: [
          "An operator in training needs direct supervision by an appropriately licensed operator. Record each task, system, supervisor and date.",
          "A restricted license is system-specific. Ask the Board about a transfer before relying on it at another system. Check the current examination and application criteria separately.",
        ] },
        { heading: "Reconcile station hours", points: [
          "Read both meters at shift boundaries and check for resets. If cumulative pump-hours exceed shift length, some overlap must have occurred.",
          "Inactive periods can mean more overlap than the minimum. Use start and stop times to reconstruct the actual overlap.",
        ] },
      ],
      formulas: [{ name: "Minimum overlap for two pumps", formula: "Larger of zero and (pump A hours + pump B hours − shift hours)",
        note: "Applies only to two pumps measured over the same uninterrupted shift." }],
      table: {
        title: "Selected Idaho Class I criteria under IDAPA 24.05.01",
        columns: ["Route", "Operating experience", "Additional check"],
        rows: [
          ["Class I Restricted", "260 relevant on-site hours in 12 consecutive months with a system", "16 hours of relevant continuing education"],
          ["Class I", "1,600 relevant on-site hours or a Board-approved Class I apprenticeship", "Confirm completion and application evidence"],
        ],
      },
      keyFacts: [
        { label: "Restricted license", value: "Specific to one system" },
        { label: "Trainee supervision", value: "Direct supervision by an appropriately licensed operator" },
      ],
      workedExample: "Pump A ran seven hours and pump B five during an eight-hour shift. Step 1: Add the individual readings for 12 pump-hours. Step 2: Check event logs for at least four hours of overlap. Use the shift record for personnel time.",
      takeaway: "Track operator experience, education and equipment runtime in separate records.",
      mistakes: [
        "Adding course hours to operating hours",
        "Treating concurrent pump time as employee attendance",
      ],
    },
    cards: [
      ["What Idaho credential covers a defined small combined system?", "Very Small Wastewater Systems."],
      ["What limits Class I Restricted?", "The license is specific to a system."],
      ["Who supervises an Idaho operator in training?", "An appropriately licensed operator provides direct supervision."],
      ["What is the restricted experience threshold?", "260 relevant on-site hours during 12 consecutive months with a system."],
      ["How are pump-hours measured?", "Subtract starting from ending counter readings after checking continuity."],
      ["When can pump-hours exceed a shift’s length?", "Two or more pumps ran concurrently."],
    ],
    practice: [
      [
        "An Idaho trainee joins a collection shift. What staffing arrangement satisfies the trainee supervision rule?",
        "Direct oversight by an appropriately licensed operator", "A weekly review by a remote training coordinator", "Informal pairing with a second trainee", "Monthly review by a payroll supervisor",
        "Rule 200 requires direct supervision by an appropriately licensed operator.", "e",
      ],
      [
        "A facility includes a small collection network and limited treatment. What license description merits comparison with the facility definition?",
        "Very Small Wastewater Systems", "Wastewater Laboratory Analyst", "Class IV Drinking Water Distribution", "Land Application Operator",
        "The combined system option has specific size and process limits that must be checked together.", "m",
      ],
      [
        "An Idaho restricted applicant has 245 qualifying on-site hours in the period and 20 relevant education hours. Which gap remains?",
        "15 operating hours", "11 operating hours", "5 education hours", "4 education hours",
        "The operating threshold is 260 hours. Extra education does not fill the 15-hour operating gap.", "m", "260-245",
      ],
      [
        "A pump counter advances from 613.5 to 620.25 hours without resetting. How long did the pump run?",
        "6.75 hours", "7.25 hours", "6.25 hours", "5.75 hours",
        "Subtract the beginning counter value from the end value.", "e", "620.25-613.5",
      ],
      [
        "The standby unit records more hours than its partner for the first time this month. Which log best explains the change?",
        "Duty rotation and downtime records", "The next planned training calendar", "Weekly technician attendance totals", "The original pump delivery invoice",
        "Lead rotation and downtime affect how long each unit runs.", "m",
      ],
      [
        "A reading drops from 970 to 12 after a panel replacement. What should happen before reporting runtime?",
        "Reconcile old and replacement meter records", "Subtract the readings and use the absolute value", "Treat 12 as the entire month’s runtime", "Report zero operating time for the month",
        "A replacement breaks the counter series. Establish the changeover readings before totaling the intervals.", "h",
      ],
    ],
    mock: [
      [
        "The same utility hires a Class I Restricted holder at a different collection system. Which issue requires board confirmation?",
        "Authority for the new system", "The number of employees in the shared payroll", "The number of pumps installed at the old site", "The brand of controls used at both sites",
        "The license restriction follows a specific system even when the employer remains the same.", "m",
      ],
      [
        "An applicant documents 280 eligible operating hours and 12 relevant continuing education hours. How much additional education is needed for Class I Restricted?",
        "4 hours", "8 hours", "12 hours", "16 hours",
        "Subtract 12 from the separate 16-hour education requirement.", "m", "16-12",
      ],
      [
        "A station has two pumps. Each ran six hours during a ten-hour period. What is the minimum possible time both ran together?",
        "2 hours", "4 hours", "6 hours", "8 hours",
        "Twelve combined hours exceed the ten-hour window by two. Any idle interval increases the necessary overlap.", "h", "6+6-10",
      ],
      [
        "Which document best distinguishes a trainee’s actual on-site duty from unattended station operation?",
        "Verified daily task records", "An automatic daily pump-runtime export", "A monthly station energy bill", "A report of station alarm acknowledgments",
        "A verified task record links a person to a system and work period. Equipment counters run independently.", "m",
      ],
    ],
    sources: [
      { title: "IDAPA 24.05.01, Rules of the Board of Drinking Water and Wastewater Professionals", url: "https://adminrules.idaho.gov/rules/current/24/240501.pdf" },
    ],
  },
  IN: {
    lesson: {
      area: "local",
      title: "Indiana collection certification and accepted inspection footage",
      summary: "Prepare for Indiana’s voluntary collection route. Confirm current requirements with the Indiana Water Environment Association (IWEA), document your operating decisions and reconcile contractors’ inspection footage.",
      objectives: [
        "Identify the roles of IWEA and ABC Testing",
        "Document supervisory decisions",
        "Reconcile inspected and accepted lengths",
      ],
      lesson: [
        "IWEA’s program materials describe voluntary certification for collection operators. Confirm the available classes, qualifying experience and current exam materials through IWEA’s Certification Exams section. Indiana’s Department of Environmental Management (IDEM) handles state treatment certification separately. Its list of training providers includes IWEA. A provider listing alone does not grant a certificate or establish which courses qualify for credit.",
        "Past IWEA application instructions asked for supervisor verification and listed standardized exams from ABC Testing, a WPI service. Check the instructions for your sitting. WPI lists both 2019 and 2025 collection criteria, so the most recent publication date alone cannot tell you which to study. Keep your application receipt and a separate confirmation of the actual appointment.",
        "For a collection application, retain verification of education and give an accurate supervisor contact. When describing responsibility for work, distinguish decisions you made from work you observed. For example, a supervisor might review an inspection contract, reject unreadable footage and arrange a second visit. A crew member might operate the camera and record the obstruction that ended the survey.",
        "Apply that distinction when reporting progress. A contractor’s total footage may include repeated passes and rejected sections. Put every accepted interval on one common distance scale. Count overlapping segments once and mark missing coverage explicitly. If a second pass fills an earlier gap, add the newly accepted part to the total. Preserve rejected footage and its reason in the project record.",
      ],
      topics: [
        { heading: "Match the system and the role", points: [
          "Ask IWEA about the class, qualifying duties and required experience. Verify treatment responsibilities separately with IDEM.",
          "Provide a supervisor contact who can verify your duties. WPI publishes more than one edition of its collection criteria. Confirm the applicable outline with IWEA.",
        ] },
        { heading: "Reconcile camera surveys", points: [
          "Put accepted intervals on a common scale and mark rejected sections and gaps. When two passes show the same pipe, count each foot only once.",
          "For a rejected survey, preserve the footage and name the unmet quality criterion. Distinguish who operated the camera from who accepted the work.",
        ] },
      ],
      formulas: [{ name: "Two accepted intervals", formula: "Unique feet = first length + second length − overlap",
        note: "Only subtract overlap when both lengths refer to the same pipe." }],
      table: {
        title: "Example inspection log for a 500-foot reach",
        columns: ["Survey pass", "Accepted interval", "New coverage"],
        rows: [
          ["First", "0 to 320 ft", "320 ft"],
          ["Second", "280 to 460 ft", "140 ft"],
          ["Combined", "0 to 460 ft", "460 ft total"],
          ["Remaining", "None beyond 460 ft", "40 ft still to inspect"],
        ],
      },
      keyFacts: [
        { label: "Certification", value: "Confirm the voluntary collection route directly with IWEA" },
        { label: "Inspection credit", value: "Count unique lengths that meet the specified acceptance criteria" },
      ],
      workedExample: "On a 500-foot reach, the crew accepts footage from 0–320 ft and 280–460 ft measured from the same end. Step 1: The 40 feet from 280 to 320 appear twice. Step 2: Subtract that overlap from 500 recorded feet to obtain 460 unique feet. Step 3: Request coverage from 460 to 500 ft before closing the work order.",
      takeaway: "Tie each inspection decision to a person and each accepted length to a traceable interval.",
      mistakes: [
        "Adding overlapping passes twice",
        "Assuming the test provider identifies the current exam edition",
      ],
    },
    cards: [
      ["Who can confirm the current Indiana voluntary collection application?", "The Indiana Water Environment Association (IWEA)."],
      ["What role does ABC Testing have?", "It provides standardized testing through WPI."],
      ["Why supply an accurate supervisor contact?", "The supervisor can verify duties, dates and the decisions you made."],
      ["What is accepted footage?", "Coverage meeting the agreed inspection quality criteria."],
      ["How do repeated passes affect unique coverage?", "Overlapping accepted intervals count once."],
      ["What helps defend rejection of a survey?", "A specific unmet criterion linked to the affected footage."],
    ],
    practice: [
      [
        "IDEM lists IWEA among Indiana wastewater training providers. What does that listing establish?",
        "IWEA is a potential source of wastewater training", "Every IWEA course earns state renewal credit", "IWEA issues every Indiana treatment license", "Training attendance satisfies all experience requirements",
        "IDEM directs operators to check approval for the specific course. A provider listing alone cannot confirm credit or eligibility.", "e",
      ],
      [
        "A supervisor reviews an Indiana camera inspection log. Which entry documents a decision made by the applicant?",
        "I rejected the blurred footage and requested a second survey", "I attended the pre-inspection meeting", "The contractor recorded a second camera pass", "The inspection truck was on site for six hours",
        "Rejecting the footage and directing follow-up identifies the applicant’s own judgment. Attendance and equipment records alone leave the decision maker unclear.", "e",
      ],
      [
        "An inspector rejects footage where glare obscures a pipe joint. What should accompany the rejection?",
        "Unclear interval and failed criterion", "The total annual mileage assigned to the crew", "The price of a replacement video monitor", "The diameter of the nearest downstream sewer",
        "A decision tied to a measurable deficiency tells the contractor what needs correction.", "m",
      ],
      [
        "Two accepted passes cover feet 0–210 and 180–360 on one scale. How much unique pipe has been inspected?",
        "360 ft", "390 ft", "330 ft", "420 ft",
        "The passes overlap for 30 feet. Credit that distance once.", "m", "210+180-30",
      ],
      [
        "A contractor submits 750 feet of nonoverlapping video. Fifty feet fail the agreed image standard. How much can be credited now?",
        "700 ft", "750 ft", "800 ft", "650 ft",
        "Remove the rejected 50 feet from the accepted total until that interval meets the standard.", "m", "750-50",
      ],
      [
        "Two accepted video segments cover feet 0–240 and 290–500. What should the project manager request?",
        "Survey of the 240–290 ft gap", "A repeat survey of the first 240 feet", "Acceptance of the full 500 feet", "Conversion of the route length into miles",
        "The uncovered 50-foot gap remains even though both ends were inspected.", "h",
      ],
    ],
    mock: [
      [
        "A candidate finds two editions of collection study criteria online. Which evidence best settles the edition for the booked Indiana class?",
        "IWEA’s guidance for that sitting", "The latest date printed on either document", "A colleague’s treatment examination receipt", "The address of the chosen testing center",
        "A publisher can maintain several versions. Confirm the version applicable to the booked exam.", "m",
      ],
      [
        "A crew member observed a supervisor authorize a resurvey. How should that experience appear in the application?",
        "Describe the observation and identify the decision maker", "Claim authority for approving contractor invoices", "Claim the supervisor’s full project responsibilities", "Omit the work because another person led it",
        "Separating participation from decision authority lets the reviewer verify the applicant’s actual duties.", "m",
      ],
      [
        "Of a 600-foot reach, 450 feet have passed review. What percentage remains unaccepted?",
        "25%", "75%", "33%", "15%",
        "The unaccepted 150 feet represent one quarter of the whole reach.", "e", "(600-450)/600*100",
      ],
      [
        "A new 90-foot pass fills a 50-foot gap and repeats accepted footage elsewhere. What should change in the progress report?",
        "Increase unique coverage by 50 feet", "Increase unique coverage by 90 feet", "Reduce accepted coverage by 40 feet", "Leave the missing interval unresolved",
        "The resurvey supplies 50 new feet. The remaining 40 were already accepted.", "h",
      ],
    ],
    sources: [
      { title: "US EPA · CMOM § 2.4.3.1, CCTV inspection records", url: "https://www.epa.gov/sites/default/files/2015-10/documents/cmom_guide_for_collection_systems.pdf" },
      { title: "IWEA · Education and certification exams", url: "https://indianawea.org/" },
      { title: "IDEM · Wastewater associations and training providers, April 2026", url: "https://www.in.gov/dA/f33c8eb508/wastewater_cert_training_providers.pdf?language_id=1" },
      { title: "WPI · Standardized collection exam study criteria", url: "https://www.gowpi.org/services/abc-testing/standardized-exams/standardized-wastewater-collection-operator-exams/" },
      { title: "IWEA · Check current collection exam instructions", url: "https://indianawea.org/collections-exams-portal-2/" },
      { title: "Indiana DEM · Treatment operator certification and continuing education", url: "https://www.in.gov/idem/cleanwater/wastewater-compliance/wastewater-operator-certification-and-continuing-education/" },
    ],
  },
  KS: {
    lesson: {
      area: "local",
      title: "Kansas collection applications and production estimates",
      summary: "Kansas Water Environment Association (KWEA) offers voluntary collection certification. Check qualifying experience alongside points, then compare the cost in time of two cleaning assignments.",
      objectives: [
        "Check class eligibility against both thresholds",
        "Document qualifying operating work",
        "Estimate crew shifts from comparable records",
      ],
      lesson: [
        "Kansas Water Environment Association (KWEA) offers voluntary Collection Systems certification. Its eligibility table requires qualifying current employment, a high school diploma or GED, experience and points. The state treatment program is separate. Confirm credit for work and education with KWEA before selecting an exam. The association’s experience credit guidance calls for full-time involvement in daily operations. Document what you operated and when, including changes in job assignment.",
        "Read both columns of the class table. Classes I and II each need one year of qualifying experience and require 13 and 14 points respectively. Classes III and IV each need two years and require 16 and 18 points respectively. Keep records of daily operating responsibilities. A point total by itself does not demonstrate the duration of qualifying work.",
        "Use the same care with production estimates. A crew that cleans several short reaches may spend considerable time moving between access points. To predict a similar assignment, divide completed footage by full shift hours including routine moves. A rate based on active cleaning time alone will overstate expected daily output. Separate unusually difficult jobs and check pipe size and deposit type before comparing crews.",
      ],
      topics: [
        { heading: "Document eligibility", points: [
          "Confirm qualifying current employment and high school diploma or GED with KWEA. Retain records of daily operations, education and approved training.",
          "Check both minimums below. For example, 16 points and one year still fall short of the experience requirement for Class III.",
        ] },
        { heading: "Select a useful production rate", points: [
          "Use all paid crew-hours for scheduling. A nozzle-only production rate leaves out travel and setup.",
          "Pool route totals before dividing. Compare like pipe conditions, service interruptions and access restrictions.",
        ] },
      ],
      formulas: [{ name: "Crew production", formula: "Accepted feet cleaned ÷ paid crew-hours",
        note: "For a time estimate, divide planned feet by the rate on comparable work." }],
      table: {
        title: "KWEA minimum points and operating experience",
        columns: ["Class", "Points", "Qualifying years"],
        rows: [
          ["I", "13", "1"],
          ["II", "14", "1"],
          ["III", "16", "2"],
          ["IV", "18", "2"],
        ],
      },
      keyFacts: [
        { label: "KWEA Classes I and II", value: "13 and 14 points respectively, each with one year" },
        { label: "KWEA Classes III and IV", value: "16 and 18 points respectively, each with two years" },
      ],
      workedExample: "A route produced 2,400 feet in eight paid hours, six spent cleaning. Step 1: Divide by eight for a planning rate of 300 feet per paid hour. Step 2: A comparable 1,500-foot assignment should take about five paid hours.",
      takeaway: "For applications and schedules, use a measure that matches the actual requirement.",
      mistakes: [
        "Trading excess points for missing years",
        "Using nozzle time as the full shift duration",
      ],
    },
    cards: [
      ["Which organization offers voluntary Kansas collection exams?", "KWEA."],
      ["What are the Class II thresholds?", "14 points and one qualifying year."],
      ["Which classes require two years?", "Classes III and IV."],
      ["What should an operating experience record show?", "Employment dates and actual daily operating responsibilities."],
      ["What is a paid-hour production rate?", "Completed footage divided by all paid hours in the period."],
      ["What can make a short reach slower per foot?", "More setup and travel relative to the length cleaned."],
    ],
    practice: [
      [
        "A Kansas employee has 14 confirmed points, one qualifying year and the required employment and education. Which highest class meets those thresholds?",
        "Class II", "Class I", "Class III", "Class IV",
        "Class II needs 14 points and one year. The next class needs 16 points and two years.", "m",
      ],
      [
        "Which education record satisfies the basic KWEA school requirement?",
        "A high school diploma or GED", "A pump vendor attendance slip", "A utility equipment checklist", "A shift evaluation form",
        "KWEA lists high school completion or a GED among the application requirements.", "e",
      ],
      [
        "An applicant has 17 accepted points and three qualifying years. What is missing from the Class IV numeric requirements?",
        "One point", "One year", "Two years", "Three points",
        "Class IV requires 18 points and two years. The applicant meets the time threshold.", "m",
      ],
      [
        "A crew completes 3,600 feet in nine paid hours, including three hours of setup and travel. What is the paid-hour rate?",
        "400 ft/hour", "600 ft/hour", "1,200 ft/hour", "300 ft/hour",
        "Divide by all nine paid hours to include recurring setup and travel.", "m", "3600/9",
      ],
      [
        "Which past route best predicts production on short residential reaches with heavy roots?",
        "Similar short routes with roots", "Long straight mains with light deposits", "A new unoccupied subdivision’s clean pipes", "A long force main undergoing leak testing",
        "Length, access and deposit type affect time needed for each foot of work.", "e",
      ],
      [
        "A report compares two crews by averaging their hourly rates despite unequal hours. How should combined productivity be calculated?",
        "Divide total footage by total paid crew-hours", "Divide combined footage by the shorter shift", "Add both hourly rates and divide by two", "Use the faster crew’s average as the total",
        "The combined rate must weight each crew by its time worked.", "h",
      ],
    ],
    mock: [
      [
        "An employee meets the KWEA experience and point thresholds but has left qualifying employment. Which condition still needs attention?",
        "Current qualifying employment", "A third year of supervisory experience", "An additional public water license", "Membership on a county advisory board",
        "KWEA lists current qualifying employment separately from historical experience and points.", "m",
      ],
      [
        "A candidate with two qualifying years increases from 14 to 16 accepted points. Which higher class now meets both numeric thresholds?",
        "Class III", "Class IV", "Class II", "Class I",
        "Class III requires two years and 16 points. Class IV still requires two more points.", "m",
      ],
      [
        "Crew A cleans 900 feet in three hours and B cleans 2,100 feet in seven hours. What is the combined rate per crew-hour?",
        "300 ft/hour", "600 ft/hour", "210 ft/hour", "430 ft/hour",
        "The crews completed 3,000 feet in ten total crew-hours.", "m", "(900+2100)/(3+7)",
      ],
      [
        "At 250 feet per paid hour, an assignment has 2,100 feet left. How many full eight-hour shift slots must the scheduler reserve if partial slots cannot be booked?",
        "2 slots", "1 slot", "3 slots", "4 slots",
        "One shift covers 2,000 feet. The remaining 100 feet require a second slot under this booking rule.", "h",
      ],
    ],
    sources: [
      { title: "KWEA Voluntary Certification Program for Water & Wastewater Operators", url: "https://www.kwea.net/training/water-wastewater-certification.html" },
      { title: "KWEA / ABC Certification Requirements", url: "https://www.kwea.net/training/certification-requirements.html" },
    ],
  },
  MI: {
    lesson: {
      area: "local",
      title: "Michigan classification planning and boundary meters",
      summary: "Michigan adopted collection rules, but EGLE estimates initial classifications and exams no earlier than mid to late 2028. This is planning and operations practice. The MWEA maintenance credential is voluntary and separate.",
      objectives: [
        "Separate pending state exams from voluntary credentials",
        "Identify a contributing municipality",
        "Reconcile volume across a shared boundary",
      ],
      lesson: [
        "Michigan has adopted collection system certification rules. The Department of Environment, Great Lakes, and Energy (EGLE) must first classify systems. Its published estimate places initial classifications and exams no earlier than mid to late 2028. Treat that estimate as a planning horizon and check EGLE for updates. C1 is the highest class. Voluntary collection maintenance credentials offered through MWEA remain separate from state certification. If a treatment operator already works in collection, ask EGLE about possible restricted certification or exam eligibility after classification. A treatment credential does not create an immediate collection class.",
        "A contributing municipality sends wastewater to a treatment plant owned by another unit of government. Draw a boundary around the system and identify each incoming connection, outgoing connection and place where wastewater can accumulate. Confirm which utility maintains each meter and whether reported values represent a flow rate or a total volume.",
        "To compare a day’s incoming and outgoing volumes, account for changes in stored wastewater. When storage rises, part of the incoming flow has yet to cross the boundary. Align the start and end times for all meters and check for missing intervals. Investigate any remaining difference before attributing it to leaks or billing errors.",
      ],
      topics: [
        { heading: "Read the proposed assignment", points: [
          "Use the service or design population to discuss the group with EGLE. Ask EGLE to confirm classification, restricted options and registration availability.",
          "Wait for an official exam notice before scheduling. A treatment certificate does not automatically confer a collection class.",
        ] },
        { heading: "Reconcile a municipal boundary", points: [
          "Map every inlet, outlet and storage location. Match meter IDs, start times and end times before comparing totals.",
          "A tank that fills retains some inflow. A tank that drains contributes to exports. Check missing intervals and meter accuracy before assigning a discrepancy to leakage.",
        ] },
      ],
      formulas: [{ name: "Daily balance for a single outlet", formula: "Estimated export = total inflow − (closing storage − opening storage)",
        note: "Use volumes in the same units and account for other withdrawals or losses separately." }],
      table: {
        title: "Michigan rule bands for planning · EGLE assigns the class",
        columns: ["Class", "Population served or designed to serve"],
        rows: [
          ["C1", "50,000 or more"],
          ["C2", "10,000 to 49,999"],
          ["C3", "2,000 to 9,999"],
          ["C4", "150 to 1,999 unless EGLE requires otherwise"],
        ],
      },
      keyFacts: [
        { label: "State framework", value: "C1 is the highest of C1–C4" },
        { label: "Planning status", value: "EGLE must classify systems before state exam selection" },
      ],
      workedExample: "A town receives 82,000 gallons over one day. Stored volume rises by 7,000 gallons during the same day. Assume one outlet and no losses. Step 1: Subtract the increase from inflow to estimate 75,000 gallons exported. Step 2: Compare that estimate with the receiving utility’s meter over the same day.",
      takeaway: "A state classification comes from EGLE. A defensible flow comparison comes from matching boundaries and time periods.",
      mistakes: [
        "Treating a forecast as an exam booking",
        "Counting an increase in storage as water already exported",
      ],
    },
    cards: [
      ["Which Michigan collection class is highest?", "C1."],
      ["What comes before state exam selection?", "EGLE classification of the collection system."],
      ["What is a contributing municipality?", "A public-serving system sending wastewater to another government’s treatment plant."],
      ["What does a boundary totalizer record?", "Accumulated volume crossing the measuring point."],
      ["How does filling storage affect export?", "Some incoming wastewater remains in the system."],
      ["What distinguishes MWEA maintenance certification?", "It is voluntary and separate from EGLE state certification."],
    ],
    practice: [
      [
        "A council budget assumes C4 is Michigan’s highest collection class. Which label belongs at the top of the state hierarchy?",
        "C1", "C2", "C3", "C4",
        "Michigan ranks its collection classes with C1 highest.", "e",
      ],
      [
        "A worker presents a voluntary MWEA maintenance certificate. How should a supervisor record it during state program planning?",
        "As a separate voluntary credential", "As a state collection class assignment", "As an EGLE treatment license renewal", "As proof of a state exam appointment",
        "The voluntary maintenance program does not confer an EGLE collection certificate.", "e",
      ],
      [
        "A village sends wastewater to a plant owned by another city. Which Michigan planning term describes the village?",
        "Contributing municipality", "Receiving treatment authority", "Industrial discharger", "Private onsite operator",
        "EGLE includes public systems sending wastewater to another government’s plant in this definition.", "m",
      ],
      [
        "A closed district receives 120,000 gallons and increases storage by 18,000 gallons. What volume should leave during that period?",
        "102,000 gal", "138,000 gal", "120,000 gal", "18,000 gal",
        "Subtract the retained volume from the total received.", "m", "120000-18000",
      ],
      [
        "An upstream report covers midnight to midnight. The receiver uses 07:00 to 07:00. Which comparison should precede a discrepancy claim?",
        "Rebuild both totals over the same interval", "Compare the totals under the same date label", "Subtract seven hours from the larger volume", "Use each utility’s peak hourly flow",
        "Different reporting windows capture different flows. Reconcile timestamps before comparing volumes.", "m",
      ],
      [
        "A station exported more than it received while a storage tank drained. Which evidence tests whether storage explains the excess?",
        "Opening and closing tank volumes", "The tank’s total design capacity", "Pump nameplate motor power", "The highest depth recorded last year",
        "The change in stored volume measures the additional water available for export.", "h",
      ],
    ],
    mock: [
      [
        "A contractor advertises a guaranteed state exam date based on EGLE’s earliest estimate. What would substantiate an actual booking?",
        "An official schedule and confirmed registration", "The effective date of the administrative rules", "A local maintenance class enrollment", "The date of the municipal budget meeting",
        "A projected implementation period cannot establish an individual appointment.", "m",
      ],
      [
        "A township owns its sewers but sends flow to an adjacent city. Which record best establishes the destination for a meter reconciliation?",
        "The interconnection map and receiving meter ID", "The statewide list of treatment exams", "The annual number of residential bills", "The estimated length of private laterals",
        "The transfer point and meter identity define which volume the receiving utility should report.", "m",
      ],
      [
        "A municipality exports 79,000 gallons, including 9,000 gallons released from storage. A second independent inlet supplied 12,000 gallons. How much came through the main inlet if the balance closes?",
        "58,000 gal", "70,000 gal", "88,000 gal", "67,000 gal",
        "Deduct the storage release and the other inlet contribution from the export volume.", "h", "79000-9000-12000",
      ],
      [
        "A receiver’s daily total is low. Its telemetry record has a two-hour gap while local cumulative readings remain available. Which check most directly tests the discrepancy?",
        "Compare start and end totalizer readings", "Reduce estimated inflow to match the report", "Assume zero transfer for the missing period", "Use the previous month’s daily average",
        "A continuous local totalizer can preserve volume across a gap in transmitted readings.", "h",
      ],
    ],
    sources: [
      { title: "Collection system & RTB certs", url: "https://www.michigan.gov/egle/about/organization/water-resources/wastewater/operator-certification/municipal/collection-system-rtb-certs" },
      { title: "Sewerage Systems, Michigan Administrative Rules, effective April 29, 2026", url: "https://ars.apps.lara.state.mi.us/AdminCode/DownloadAdminCodeFile?FileName=R%20299.2901%20to%20R%20299.2974.pdf" },
      { title: "Michigan Water Environment Association · Technical certifications", url: "https://www.mi-wea.org/technical_certifications.php" },
    ],
  },
  MT: {
    lesson: {
      area: "local",
      title: "Montana snowmelt and minimum night flow",
      summary: "Prepare for a thaw investigation. Montana DEQ lists 1C and 3C among municipal treatment resources. A separate statewide collection exam is unconfirmed.",
      objectives: [
        "Recognize Montana treatment exam labels",
        "Build a comparable nighttime baseline",
        "Screen branches for persistent excess flow",
      ],
      lesson: [
        "Montana DEQ lists 1C and 3C municipal wastewater exams among treatment resources. Its distribution category concerns drinking water. The reviewed program materials do not confirm separate collection grades or an exam. Confirm the duties and issuing body for a sewer position before choosing training. These flow comparisons are general collection skills.",
        "A town suspects thawing snow is adding water to sanitary sewers. Select several nights before the thaw with stable weather, similar occupancy and comparable business activity. Compare the same quiet interval on each night. Never assume sanitary use falls to zero. Overnight shifts, cleaning and continuous industrial processes may contribute legitimate flow. Record thaw timing, snow cover and temperatures alongside the flow chart. Compare similar weekdays so a weekend shift change does not look like a weather response.",
        "Review the minimum sustained rate during the thaw against that baseline. Check the gauge record for missing values and compare water use at large customers. A brief afternoon rise points toward a different entry mechanism than a nighttime elevation lasting many days. Rank branches by the size and persistence of the change. Flag where timing or customer patterns make a comparison uncertain and request targeted evidence before recommending repairs.",
      ],
      topics: [
        { heading: "Identify the role", points: [
          "Check whether the posting assigns sewer maintenance, plant operation or both. Ask which authority issues the requested credential.",
          "Look under municipal treatment for 1C and 3C. The drinking water distribution category addresses a different network.",
        ] },
        { heading: "Build a defensible baseline", points: [
          "Compare the same quiet hours on dry nights with similar occupancy and commercial schedules. Ordinary sewage flow can continue overnight.",
          "Compare the onset of thaw, sustained groundwater levels and shifts at local factories. Report gaps in the record before estimating a full-night volume.",
        ] },
      ],
      formulas: [{ name: "Excess volume", formula: "(Observed gpm − baseline gpm) × minutes",
        note: "For changing rates, estimate each interval separately and add the volumes." }],
      table: {
        title: "Example during a three-hour thaw with a 42 gpm baseline",
        columns: ["Hour", "Measured rate", "Gallons above baseline"],
        rows: [
          ["01:00–02:00", "56 gpm", "840"],
          ["02:00–03:00", "68 gpm", "1,560"],
          ["03:00–04:00", "60 gpm", "1,080"],
          ["Total", "180 minutes", "3,480"],
        ],
      },
      keyFacts: [
        { label: "Credential scope", value: "1C and 3C are municipal wastewater treatment references" },
        { label: "Screening measure", value: "Nighttime flow above a comparable dry baseline" },
      ],
      workedExample: "A branch normally carries 42 gpm overnight. During thaw it carries 68 gpm. Step 1: Subtract 42 from 68 to find 26 gpm above baseline. Step 2: At that constant difference, a three-hour interval adds 26 × 180 = 4,680 gallons.",
      takeaway: "An elevated minimum suggests where to investigate. It does not identify the source by itself.",
      mistakes: [
        "Treating overnight use as zero",
        "Comparing a holiday period with a normal industrial shift",
      ],
    },
    cards: [
      ["Where does DEQ list municipal 1C and 3C exams?", "Among wastewater treatment resources."],
      ["What does Montana’s distribution category cover?", "Drinking water distribution."],
      ["What is a night-flow baseline?", "Typical sustained flow during a comparable quiet period."],
      ["Why check seasonal occupancy?", "Changes in customers can change normal sanitary flow."],
      ["What does a prolonged thaw response warrant?", "Comparison with groundwater conditions and customer discharges."],
      ["How do you convert steady excess gpm to volume?", "Multiply the excess rate by minutes observed."],
    ],
    practice: [
      [
        "A Montana course provider cites DEQ’s municipal 3C listing as proof of a sewer exam. What does the listing establish?",
        "A municipal wastewater treatment exam", "A sewer inspection certification class", "A collection maintenance supervisor grade", "A distribution maintenance endorsement",
        "DEQ places 3C among its municipal wastewater treatment references.", "e",
      ],
      [
        "Which source would best substantiate a proposed Montana collection grade?",
        "A program’s named sewer credential", "A table of drinking water distribution exams", "A treatment plant classification notice", "A map of existing municipal sewer mains",
        "A directly identified credential and authority are needed to verify collection grades.", "e",
      ],
      [
        "A ski community’s occupancy doubles for a holiday. Which baseline best isolates the effect of snowmelt?",
        "Dry nights with similar occupancy and schedules", "The lowest night recorded during the off-season", "Peak afternoon flow on the holiday itself", "Average flow during a summer road closure",
        "Matching customer activity reduces the effect of ordinary changes in sanitary demand.", "m",
      ],
      [
        "Night flow increases from 35 to 58 gpm for exactly two hours. What volume is above baseline?",
        "2,760 gal", "1,380 gal", "6,960 gal", "4,200 gal",
        "The excess is 23 gallons per minute for 120 minutes.", "m", "(58-35)*120",
      ],
      [
        "A flow logger reports zero for every interval during a documented communications outage. How should those points be used?",
        "Flag the gap for verification", "Use them as the seasonal minimum", "Average them into each nightly baseline", "Estimate a complete cessation of flow",
        "Missing telemetry can appear as zero. Check local records before accepting those values.", "m",
      ],
      [
        "A branch rises every night at the start of a new factory shift, including before snowmelt. What is the strongest next comparison?",
        "Factory water use and production schedules", "The afternoon temperature at a distant site", "Annual snowfall for the entire county", "The age of the oldest pipe in town",
        "A recurring shift-related signal may explain increased nighttime flow independently of snowmelt.", "h",
      ],
    ],
    mock: [
      [
        "A Montana job combines sewer inspection with municipal plant operation. Which part of the assignment makes the 1C and 3C table relevant?",
        "The treatment plant operating duties", "The sewer inspection camera work", "The drinking water route assignment", "The private lateral survey schedule",
        "The state table identifies treatment exams. Check the plant’s actual classification for the appropriate route.", "m",
      ],
      [
        "A branch normally carries 80 gpm and now carries 100 gpm overnight. How large is the increase relative to normal?",
        "25%", "20%", "80%", "125%",
        "The 20 gpm increase divided by 80 gpm gives 0.25.", "m", "(100-80)/80*100",
      ],
      [
        "Which pattern most strongly supports checking direct surface entry during snowmelt?",
        "Surges as runoff reaches a low cover", "Stable flow through days of snow and thaw", "A steady increase tracking a new night shift", "Periodic peaks tied to a pump test schedule",
        "Rapid response at the time of surface runoff points toward a possible direct connection.", "m",
      ],
      [
        "One branch shows persistent excess flow but another has missing nighttime records. How should the comparison be reported?",
        "Report the excess and the data gap", "Rank the unmeasured branch as the lowest priority", "Assign both branches the measured excess rate", "Report an exact town-wide infiltration total",
        "The observed increase is useful, but an unmeasured branch prevents a complete comparison.", "h",
      ],
    ],
    sources: [
      { title: "DEQ, Water and Wastewater Operator Certification", url: "https://deq.mt.gov/water/Programs/operator" },
      { title: "Montana Code Annotated 2025, 37-42-104", url: "https://mca.legmt.gov/bills/MCA/title_0370/chapter_0420/part_0010/section_0040/0370-0420-0010-0040.html" },
    ],
  },
  NE: {
    lesson: {
      area: "local",
      title: "Nebraska collection boundaries and force main turnover",
      summary: "Distinguish Nebraska’s voluntary NWEA collection exam from Title 197 treatment credentials. Estimate force main turnover during low flow.",
      objectives: [
        "Interpret Title 197 facility terminology",
        "Estimate travel time in a full main",
        "Explain the effect of intermittent pumping",
      ],
      lesson: [
        "Nebraska Title 197 defines collection as the part of a wastewater facility that gathers and transports wastewater. Its operator certificate list includes Class L, municipal Classes I through IV and Industrial Classes I through IV. The Nebraska Water Environment Association (NWEA) offers a separate voluntary ABC collection exam. Check with NWEA about the exam grade and with your employer about recognition. Confirm any assigned treatment responsibilities with Nebraska’s certification program. Appendix A treats a municipal system consisting solely of sewers, lift stations and chlorination as collection for the plant point rating. Keep that rating decision separate from the operator certificate list.",
        "Consider a lift station transferring wastewater from a small community to another facility. A force main can remain full when pumping stops. Estimate the time needed to displace one pipe volume by dividing the stored gallons by the average forward flow in gallons per minute. For a cycling station, calculate that average over elapsed time including periods between runs.",
        "A long interval between pump cycles can increase wastewater age. During low use, compare overnight flows and event histories with receiving facility odor reports. Distinguish movement through the main from time spent in the upstream wet well. Mixing, backflow and changes in pump output limit the estimate. Use the result to investigate timing with the receiving operator.",
      ],
      topics: [
        { heading: "Check the facility boundary", points: [
          "Appendix A addresses the plant rating of a network with only collection, lift stations and chlorination. Keep that determination separate from an operator’s certificate.",
          "Check the treatment responsibilities in your job description before choosing a municipal, industrial or Class L route.",
        ] },
        { heading: "Account for cycling", points: [
          "Use delivered volume over elapsed time, including idle periods. Pump discharge while running overstates the average rate on an intermittent station.",
          "Compare estimates with receiving station observations. Mixing, backflow and time in the wet well affect the age of the arriving wastewater.",
        ] },
      ],
      formulas: [{ name: "Nominal turnover time", formula: "Full main volume in gallons ÷ average forward gpm",
        note: "The result is in minutes. With no forward flow, a displacement time cannot be calculated from this rate." }],
      table: {
        title: "Example for a full 12,000-gallon force main",
        columns: ["Delivery over two hours", "Average flow", "One nominal volume"],
        rows: [
          ["12,000 gallons", "100 gpm", "2 hours"],
          ["6,000 gallons", "50 gpm", "4 hours"],
          ["3,000 gallons", "25 gpm", "8 hours"],
        ],
      },
      keyFacts: [
        { label: "Rule scope", value: "Collection is a function within the facility definition" },
        { label: "Travel estimate", value: "Full-pipe volume divided by average forward flow" },
      ],
      workedExample: "A main holds 12,000 gallons. The station moves 6,000 gallons over two hours. Step 1: Average flow is 6,000 ÷ 120 = 50 gpm. Step 2: One nominal pipe volume takes 12,000 ÷ 50 = 240 minutes, or four hours.",
      takeaway: "Use actual forward volume over elapsed time when estimating turnover in a cycling system.",
      mistakes: [
        "Using the running pump rate for the full day",
        "Ignoring upstream detention in the wet well",
      ],
    },
    cards: [
      ["What does collection mean in Nebraska Title 197?", "The facility function that gathers and transports wastewater."],
      ["What does the Industrial I–IV series describe?", "Industrial treatment operator credentials."],
      ["What is nominal force main turnover time?", "Time to move a volume equal to the full main volume."],
      ["What belongs in elapsed time?", "Both pump operating and idle periods."],
      ["How does reduced average forward flow affect turnover?", "The same pipe volume takes longer to displace."],
      ["What adds wastewater age before transfer?", "Time spent in upstream storage such as a wet well."],
    ],
    practice: [
      [
        "A Nebraska analyst finds collection defined within a wastewater facility. Which additional document would establish a dedicated operator examination?",
        "An exam listing naming collection separately", "A map of the facility’s service area", "A definition of wastewater conveyance", "A pumping station design summary",
        "A facility definition describes functions. A distinct exam requires its own program evidence.", "e",
      ],
      [
        "A permit file identifies an Industrial II treatment facility. How should a sewer training coordinator interpret the numeral?",
        "An industrial treatment class", "An assigned collection maintenance grade", "The maximum number of duty pumps", "A stormwater inspection credential",
        "Nebraska’s industrial series concerns treatment classification and certification.", "e",
      ],
      [
        "A full force main holds 18,000 gallons and average forward flow is 150 gpm. What is its nominal turnover time?",
        "120 minutes", "90 minutes", "150 minutes", "180 minutes",
        "Divide stored gallons by gallons per minute to get minutes.", "e", "18000/150",
      ],
      [
        "A pump moves 400 gpm for 15 minutes in each hour. With no reverse flow, what is the hourly average rate?",
        "100 gpm", "400 gpm", "300 gpm", "150 gpm",
        "The pump moves 6,000 gallons over an elapsed 60 minutes.", "m", "400*15/60",
      ],
      [
        "Station runtime is unchanged but measured forward volume falls. Which input should be revised for a turnover estimate?",
        "Average delivered flow for the period", "The main’s surveyed length", "The receiving facility’s classification", "The calendar month of installation",
        "Measured forward volume captures a change in actual delivery that runtime alone misses.", "m",
      ],
      [
        "A receiving plant reports odors after long periods between deliveries. Which information best tests the timing connection?",
        "Pump starts, upstream storage and arrival times", "Only the annual average treatment flow", "The street names along the gravity network", "The size of the facility’s chemical storage room",
        "Station and arrival records allow comparison of wastewater age with the timing of odor events.", "h",
      ],
    ],
    mock: [
      [
        "A Nebraska applicant sees a Class L treatment credential and assumes L means lift station. Which reference should resolve the interpretation?",
        "Title 197 operator certificate categories", "The utility’s lift station equipment tags", "The electrical contractor’s project index", "The local route naming convention",
        "Class L appears in Nebraska’s treatment categories. A facility abbreviation cannot establish an exam route.", "m",
      ],
      [
        "If forward flow halves while force main volume stays fixed, what happens to estimated turnover time?",
        "It doubles", "It halves", "It stays constant", "It falls by one quarter",
        "Volume divided by half the original rate gives twice the original time.", "m",
      ],
      [
        "A main holds 9,000 gallons. Each cycle delivers 1,500 gallons forward. How many complete cycles displace one nominal pipe volume?",
        "6 cycles", "5 cycles", "8 cycles", "9 cycles",
        "Divide 9,000 by 1,500 gallons per cycle.", "e", "9000/1500",
      ],
      [
        "An analyst predicts arrival using pipe turnover alone. Wastewater had already spent two hours stored upstream. What did the analysis omit?",
        "Residence in the wet well before pumping", "The receiving operator’s certification class", "The station’s longest discharge pipe diameter", "A mandatory adjustment for calendar date",
        "The force main calculation begins after pumping. Earlier wet well storage also contributes to total age.", "h",
      ],
    ],
    sources: [
      { title: "Nebraska Water Environment Association, Collection Systems Committee", url: "https://nebwea.org/index.php/committees/collectionsystems" },
      { title: "Title 197, Chapter 1 §001.03 and Chapter 3 §001", url: "https://dwee.nebraska.gov/sites/default/files/titles/Title%20197%20Effective%2004-06-2020.pdf" },
      { title: "Wastewater Treatment Facility Operator Certification Program", url: "https://dwee.nebraska.gov/surface-water/wastewater/wastewater-treatment-facility-operator-certification-program" },
    ],
  },
  NJ: {
    lesson: {
      area: "local",
      title: "New Jersey C licenses and basin response to rain",
      summary: "Check the New Jersey C license for public wastewater collection work. Then use storm and dry-weather records to compare basins of different sizes.",
      objectives: [
        "Select the public collection license series",
        "Compare storm response per acre",
        "Recognize nested meter boundaries",
      ],
      lesson: [
        "New Jersey’s Department of Environmental Protection (NJDEP) uses C for public wastewater collection and S for public treatment. Under N.J.A.C. 7:10A-1.14, NJDEP classifies collection systems by population served or population equivalent. For example, if NJDEP uses the flow basis of 100 gallons per person per day, 600,000 gallons per day represents 6,000 people. That falls in the C-2 band of 1,501–15,000. Confirm the assigned class before applying.",
        "Use Table IIIA of 7:10A-1.15 to check your own experience. A C-1 applicant with only a high school diploma needs the approved introductory course. Classes C-2 through C-4 also require approved advanced collection training. A shared introductory course for C-1 and S-1 does not establish advanced collection credit. To request a waiver, submit transcripts and relevant course descriptions listing the textbooks. NJDEP must accept the equivalency. Echelon provides independent practice without licensing credit.",
        "During wet weather, the collection staff may need to identify which drainage area contributes the largest response relative to its size. Begin with comparable storm and dry periods. Subtract the expected dry volume from the measured storm volume at each outlet. Divide the excess gallons by the acres tributary to that meter.",
        "Map the contributing areas before adding results. An upstream branch can already be included at the downstream outlet. Check for flow diversions, differences in local rainfall and delays between gauges. A high number of gallons per acre helps direct inspection. It cannot by itself distinguish a direct connection from groundwater entering defective joints.",
      ],
      topics: [
        { heading: "Before enrolling in training", points: [
          "Distinguish the public collection C series from public treatment S duties. For example, Table IIIA lists one year of operating experience for C-1. A high school graduate with no higher degree needs three years for C-2.",
          "For C-2 through C-4, verify advanced collection training or an approved waiver. Check the education definitions in 7:10A-1.2 before using a degree to select an experience row.",
        ] },
        { heading: "Prioritize a basin for inspection", points: [
          "Match storms, dry baselines and observation windows. Trace the upstream boundaries so nested meters do not count the same gallons twice.",
          "Rank comparable basins by excess volume per acre. Check rainfall coverage and response timing before choosing the next inspection.",
        ] },
      ],
      formulas: [{ name: "Storm response", formula: "(Storm gallons − expected dry gallons) ÷ contributing acres",
        note: "The result screens for excess flow. Identifying an entry point still requires field evidence." }],
      table: {
        title: "Two independent basins during the same storm",
        columns: ["Basin", "Measured / expected dry", "Area", "Excess per acre"],
        rows: [
          ["East", "150,000 / 90,000 gal", "120 acres", "500 gal"],
          ["West", "190,000 / 130,000 gal", "300 acres", "200 gal"],
        ],
      },
      keyFacts: [
        { label: "Public sewers", value: "NJDEP licenses C-1 through C-4" },
        { label: "Public treatment", value: "S licenses cover a different operating function" },
      ],
      workedExample: "Two separate basins each add 60,000 gallons. Step 1: Divide by 120 acres in the first basin and 300 in the second. Step 2: The rates are 500 and 200 gallons per acre. Check rainfall coverage before prioritizing the first basin.",
      takeaway: "Use the C series for public collection duties and a mapped drainage boundary for each flow comparison.",
      mistakes: [
        "Using an S course to infer C eligibility",
        "Adding upstream flow to an outlet that includes it",
      ],
    },
    cards: [
      ["What is New Jersey’s public collection license series?", "C-1 through C-4."],
      ["Which discipline does the S series cover?", "Public wastewater treatment."],
      ["What supports a New Jersey request for equivalent training?", "Transcripts and relevant course descriptions, including the textbooks used."],
      ["How is wet-weather excess volume estimated?", "Subtract a comparable dry-weather volume."],
      ["What is a nested meter?", "A meter whose contributing area lies inside another monitored area."],
      ["Why compare excess gallons per acre?", "To account for unequal service areas when rainfall is comparable."],
    ],
    practice: [
      [
        "An operator leaves a public treatment plant for a public collection license track in New Jersey. Which designation fits the new work?",
        "C series", "S series", "N series", "T series",
        "NJDEP assigns C to public collection systems and S to public wastewater treatment.", "e",
      ],
      [
        "An applicant for C-1 has a high school diploma, no higher degree and no waiver. Which training must be documented before applying for the examination?",
        "An approved introductory course relevant to C-1", "A drinking water distribution renewal seminar", "An advanced industrial waste treatment course", "A training certificate in public treatment only",
        "The introductory course must be approved by the Department and relevant to the license. Experience is a separate requirement under Table IIIA.", "e",
      ],
      [
        "A C-3 applicant completed an advanced course for another license series. What determines whether the course can count toward the collection requirement?",
        "Course relevance and DEP approval", "Course duration and final grade alone", "The license level held by the instructor", "Approval for the other license series alone",
        "NJDEP specifies relevant approved advanced training for the higher classes.", "m",
      ],
      [
        "A 150-acre basin receives 95,000 gallons during a storm interval and normally receives 35,000. What is the excess per acre?",
        "400 gal/acre", "633 gal/acre", "233 gal/acre", "600 gal/acre",
        "Subtract 35,000 from 95,000 and divide the excess by 150 acres.", "m", "(95000-35000)/150",
      ],
      [
        "An upstream meter drains into a second monitored basin. What happens if their full volumes are added as separate contributions?",
        "Upstream flow is counted twice", "The downstream contribution is lost", "The rainfall measurement increases", "The two volumes cancel each other",
        "The downstream meter already includes the water measured upstream.", "m",
      ],
      [
        "A basin shows twice the excess per acre of a neighbor. Its rain gauge also recorded much heavier rain. Which comparison would best test a persistent difference?",
        "Storms with comparable rainfall", "One storm with even greater rainfall differences", "Only the largest daily volume in each year", "The annual cost of maintaining each meter",
        "Similar storm exposure helps separate catchment behavior from unequal rainfall.", "h",
      ],
    ],
    mock: [
      [
        "A New Jersey C-2 applicant has completed an introductory course accepted for both C-1 and S-1. Which training reference is most relevant to check next?",
        "NJDEP’s collection course requirements", "Industrial wastewater sampling schedules", "The S-series treatment plant design outline", "The drinking water renewal fee schedule",
        "The shared introductory course covers the first level. Check the advanced collection course required for C-2 and any waiver NJDEP has accepted.", "m",
      ],
      [
        "A common outlet has 84,000 excess gallons, including 31,000 from one upstream branch. With matched timing and negligible storage, what is the remaining contribution?",
        "53,000 gal", "115,000 gal", "31,000 gal", "84,000 gal",
        "Subtract the upstream contribution already present at the outlet.", "m", "84000-31000",
      ],
      [
        "East adds 40,000 gallons from 100 acres. West adds 60,000 from 300 acres under similar rain. Which area has the larger response per acre?",
        "East, at twice West’s rate", "West, at twice East’s rate", "East, at three times West’s rate", "West, at three times East’s rate",
        "East adds 400 gallons per acre and West adds 200. The larger total volume comes from the larger basin.", "h",
      ],
      [
        "A screening report names a specific cracked pipe based on one outlet’s elevated storm total. What evidence is missing?",
        "An observation linking water entry to that pipe", "A second conversion of gallons into acres", "The classification of the treatment license", "The name of the outlet meter manufacturer",
        "A basin measurement narrows the search. A particular defect needs location-specific evidence.", "m",
      ],
    ],
    sources: [
      { title: "New Jersey exam admission, N.J.A.C. 7:10A-1.15 (Cornell LII copy)", url: "https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-7-10A-1-15" },
      { title: "System classification, N.J.A.C. 7:10A-1.14 (Cornell LII copy)", url: "https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-7-10A-1-14" },
      { title: "Experience and other definitions, N.J.A.C. 7:10A-1.2 (Cornell LII copy)", url: "https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-7-10A-1-2" },
      { title: "New Jersey Office of Administrative Law, access to the current code", url: "https://www.nj.gov/oal/rules/accessp/" },
      { title: "NJDEP, Water & Wastewater System Operator Licensing", url: "https://dep.nj.gov/watersupply/drinking-water-systems/training-certification/water-wastewater-system-operator-licensing/" },
    ],
  },
  NY: {
    lesson: {
      area: "local",
      title: "New York voluntary grades and collection exam planning",
      summary: "Prepare for the voluntary NYWEA collection program. Match your system and documented experience to the grade you plan to take. This course does not grant a credential or training credit.",
      objectives: [
        "Classify a collection system by population served",
        "Check education, operating experience and training against the target grade",
        "Plan practice from the current grade outline and interpret pump records",
      ],
      lesson: [
        "The New York Water Environment Association (NYWEA) offers voluntary collection certification. New York’s treatment plant certification is separate. Use documented population served, not property or account counts. Grade 1 covers up to 1,500 people, Grade 2 covers 1,501 to 15,000, Grade 3 covers 15,001 to 50,000 and Grade 4 starts at 50,001.",
        "For the usual exam route, start with a high school diploma or GED. Grade 1 requires six months of experience at any grade. Grade 2 requires a year at Grade 2 or above. At higher grades, check both the total and where you earned it. With a high school diploma, A.A.S. or B.S. respectively, Grade 3 totals are 4½, 3 or 1½ years, including 18 months at Grade 3 or 4. Grade 4 totals are 8, 5 or 2 years, including two years at Grade 4. Check degree eligibility with NYWEA.",
        "Document four hours of confined space awareness with an agenda and the required collection operation and maintenance training. Volume 1 applies at every grade. Add Volume 2 from Grade 2 and the specified supervision course or accepted equivalent from Grade 3. Awareness training alone never authorizes entry. Send the current application, supporting documents and fee to NYWEA. Wait for approval and exam instructions before making travel plans.",
        "NYWEA lists 110 multiple-choice questions in three hours, including 10 unscored items. Answer every item. Practice with a non-programmable calculator and the posted formula sheet. NYWEA supplies the sheet at the exam. The table shows scored topic counts in the WPI outlines linked by NYWEA, effective September 15, 2025. Echelon’s independent mock uses its own question mix.",
        "Use the table to plan two short review sessions. In Grade 1, start with equipment and sewer maintenance, which together account for 54 scored items. For Grade 4, put extra time into interpreting monitoring data. A station logging 40% more pump runtime might have more inflow, less output per minute or a faulty timer. Compare measured flow, level trends and recorded starts over the same period before assigning a cause.",
        "After certification, keep completion notices for approved training earned during each five-year certificate period. Grades 1 through 4 require 10, 20, 30 and 40 approved contact hours respectively. Allow at least 45 days for renewal as the linked form recommends. The program page lists a shorter lead time, so verify the latest mailing instructions with NYWEA.",
      ],
      topics: [
        { heading: "Build your application", points: [
          "Use population served to place a system. The first three grades end at 1,500, 15,000 and 50,000 people respectively. Above 50,000 the system is Grade 4.",
          "Document six months at any grade for Grade 1 or a year at Grade 2 or higher for Grade 2. For Grades 3 and 4, check both the education row and the minimum time on a higher-grade system.",
          "Attach your diploma, course records and confined space awareness agenda. Check NYWEA’s requirements for collection O&M and supervision at your grade. An awareness course alone never authorizes entry.",
        ] },
        { heading: "Use your grade’s outline", points: [
          "NYWEA describes a three-hour ABC exam with 100 scored questions and 10 unscored questions. Bring a non-programmable calculator and practice with the formula sheet supplied at the exam.",
          "Read down your grade column. For example, Grade 1 gives 54 of 100 scored items to the first two topics. Echelon’s mock has its own mix.",
          "For a monitoring drill, compare metered gallons per run minute over two shifts. If runtime rises but delivery per minute falls, check pump performance and lift before concluding that more wastewater arrived.",
        ] },
      ],
      formulas: [{ name: "Delivery while running", formula: "Metered discharge in gallons ÷ minutes running",
        note: "Compare gpm for the same pump configuration and similar discharge head. If pumps run together, use their combined volume over the shared interval." }],
      keyFacts: [
        { label: "System grade", value: "Population served sets the grade. It does not award a personal credential." },
        { label: "Exam pacing", value: "Budget about 90 seconds per question to leave 15 minutes for review." },
      ],
      table: {
        title: "Scored questions by topic in NYWEA’s linked WPI outlines",
        columns: ["Collection topic", "Grade 1", "Grade 2", "Grade 3", "Grade 4"],
        rows: [
          ["Equipment operation and maintenance", "27", "25", "23", "23"],
          ["Sewer operation, maintenance and restoration", "27", "25", "24", "23"],
          ["Lift station operation and maintenance", "18", "18", "18", "16"],
          ["Monitoring, evaluation and adjustment", "14", "16", "18", "20"],
          ["Security, safety and administration", "14", "16", "17", "18"],
        ],
      },
      workedExample: "A system grows from 14,900 to 15,200 people served. Step 1: Compare each figure with the 15,000 upper boundary for Grade 2. Step 2: Record the date the system moved into Grade 3 and confirm how NYWEA will credit each work period.",
      takeaway: "Document when and where experience was earned. A change in system grade does not confer a personal credential.",
      mistakes: [
        "Classifying systems by account count",
        "Applying today’s population to an entire employment history",
      ],
    },
    cards: [
      ["Who administers the voluntary New York collection program?", "NYWEA."],
      ["What sets the system grade?", "Population served."],
      ["Which two Grade 1 topics account for 54 scored items together?", "Equipment and sewer operation, maintenance and restoration."],
      ["What system experience is required for Grade 2?", "One year at a Grade 2 or higher collection system."],
      ["How should you pace a 110-question, three-hour NYWEA exam?", "About 90 seconds per question leaves 15 minutes for review."],
      ["How many approved hours are required per five-year renewal period?", "10, 20, 30 and 40 contact hours for Grades 1 through 4 respectively."],
    ],
    practice: [
      [
        "An NYWEA service report lists exactly 1,500 people. Which system grade applies?",
        "Grade 1", "Grade 2", "Grade 3", "Grade 4",
        "The upper boundary of Grade 1 includes 1,500 people.", "e",
      ],
      [
        "A Grade 2 applicant documents a full year at a Grade 1 system. Which requirement remains unsupported?",
        "Experience at Grade 2 or higher", "Two years of Grade 4 supervision", "An industrial wastewater license", "A graduate engineering degree",
        "The Grade 2 experience row specifies a year on a system of Grade 2 or above.", "m",
      ],
      [
        "A candidate has 180 minutes for NYWEA’s 110 questions and wants to leave 15 minutes to review. What average time per question fits that plan?",
        "90 seconds", "99 seconds", "108 seconds", "75 seconds",
        "Budget for every question, including the unidentified unscored items. Divide 165 working minutes by 110 and convert minutes to seconds.", "m", "(180-15)*60/110",
      ],
      [
        "A training log includes an in-house confined space awareness course. What supports review of an equivalent four-hour program?",
        "An agenda showing topics and duration", "A roster naming the utility directors", "A drawing showing local manhole depths", "An inventory of inspection vehicles",
        "NYWEA asks for an agenda so the required awareness topics and duration can be evaluated.", "m",
      ],
      [
        "A Grade 3 operator has 22 approved contact hours this renewal period. How many more meet the grade total?",
        "8 hours", "18 hours", "12 hours", "3 hours",
        "Grade 3 requires 30 approved hours in the five-year period. Subtract the 22 documented hours.", "m", "30-22",
      ],
      [
        "A utility lists 6,000 accounts serving 17,500 people. Which classification uses the correct measure?",
        "Grade 3 using population served", "Grade 2 using billing accounts", "Grade 4 using population served", "Grade 1 using billing accounts",
        "The 17,500 people served fall in the 15,001 to 50,000 Grade 3 band.", "h",
      ],
    ],
    mock: [
      [
        "A New York pump station logged 40% more runtime last month. Which records best distinguish increased flow from reduced pump output?",
        "Metered volume, wet well levels and runtime for matching periods", "Monthly rainfall and the highest single inlet level", "Service population and number of sewer accounts", "Motor nameplate horsepower and the utility bill",
        "Compare gallons delivered per run minute and account for changes in stored volume. Runtime alone cannot tell you how much wastewater entered the station.", "e",
      ],
      [
        "A system serves exactly 50,000 people before adding 80 more. Which change occurs under the population table?",
        "Grade 3 to Grade 4", "Grade 2 to Grade 3", "Grade 4 to Grade 3", "Grade 3 to Grade 2",
        "The upper Grade 3 boundary includes 50,000. The expanded service population exceeds it.", "m",
      ],
      [
        "A Grade 4 applicant has 12 months of documented work at a Grade 4 system. How many more months meet the two-year Grade 4 system component of the experience table?",
        "12 months", "6 months", "18 months", "36 months",
        "The Grade 4 system component is 24 months. Twelve more are needed, and total experience also depends on education.", "m", "2*12-12",
      ],
      [
        "A high school graduate seeking Grade 3 has five years at Grade 2 and no higher-system work. Which experience gap remains?",
        "A year and a half at Grade 3 or 4", "Six months at a Grade 1 system", "Two years as a treatment supervisor", "One year at another Grade 2 system",
        "NYWEA requires 1.5 years at Grade 3 or Grade 4 for this application. Total years cannot substitute for the specified system experience.", "h",
      ],
    ],
    sources: [
      { title: "Voluntary Collection System Certification Program, NYWEA", url: "https://nywea.org/operator-certification/voluntary-collections/" },
      { title: "NYWEA voluntary collections application", url: "https://nywea.org/wp-content/uploads/2025/12/Certification-ApplicationRevised.pdf" },
      { title: "NYWEA Grade 1 study outline · WPI Class 1", url: "https://www.gowpi.org/wp-content/uploads/2025/06/Collection-%E2%80%93-Class-1.pdf" },
      { title: "NYWEA Grade 2 study outline · WPI Class 2", url: "https://www.gowpi.org/wp-content/uploads/2025/06/Collection-%E2%80%93-Class-2.pdf" },
      { title: "NYWEA Grade 3 study outline · WPI Class 3", url: "https://www.gowpi.org/wp-content/uploads/2025/06/Collection-%E2%80%93-Class-3.pdf" },
      { title: "NYWEA Grade 4 study outline · WPI Class 4", url: "https://www.gowpi.org/wp-content/uploads/2025/06/Collection-%E2%80%93-Class-4.pdf" },
      { title: "NYWEA · Voluntary collections renewal application", url: "https://nywea.org/wp-content/uploads/2025/09/Collections-Cert-renewal-application-CS.pdf" },
    ],
  },
  SD: {
    lesson: {
      area: "local",
      title: "South Dakota service thresholds and per-person flow",
      summary: "South Dakota DANR uses a 500-person or equivalent threshold for responsible collection coverage. Use per-person flow for demand analysis and verify the official population separately.",
      objectives: [
        "Check when collection certification applies",
        "Separate pond and sewer coverage",
        "Compare measured use with the population served",
      ],
      lesson: [
        "South Dakota’s Department of Agriculture and Natural Resources (DANR) requires certified coverage for wastewater collection systems serving at least 500 people or an equivalent population of 500 or more. Below that threshold DANR recommends voluntary certification. A town with seasonal businesses should confirm its applicable population equivalent with DANR before deciding that its resident count places it below the threshold. DANR’s exam information sets a 70% passing score. The certification program separately considers category and experience, so keep the examination notice and employment history together.",
        "Collection has its own Class I through IV examinations. Check the classification of the sewer system separately from the associated treatment plant. A stabilization pond certificate addresses pond treatment. Review the assigned collection operator’s credential as a separate part of staffing.",
        "For operating analysis, divide a representative daily volume by the number of people actually served. Compare matching seasons and identify large nonresidential contributions. A small community with a busy campground may show a sharp rise in reported gallons per resident even if household use stays constant. This calculation helps assess service demand. It does not determine the official regulatory population equivalent or assign a certification class.",
      ],
      topics: [
        { heading: "Check responsibility and category", points: [
          "At or above the threshold, check the credential of the operator in direct responsible charge. Below it, DANR recommends voluntary certification.",
          "Confirm classification with DANR and document operating duties in collection. A stabilization pond exam addresses treatment. It does not establish collection coverage.",
        ] },
        { heading: "Investigate changes in demand", points: [
          "Use representative daily totals and population actually served. Compare similar seasons and account for campground use and nonresidential discharge.",
          "A large per-resident value alone cannot establish the regulatory population equivalent. Check the applicable determination before deciding on coverage.",
        ] },
      ],
      formulas: [{ name: "Flow per person", formula: "Daily gallons ÷ people served",
        note: "Report gallons per person per day and identify which contributors the denominator includes." }],
      table: {
        title: "Examples using confirmed service figures",
        columns: ["Residents served", "DANR population equivalent", "Coverage finding"],
        rows: [
          ["450", "470", "Below threshold, voluntary recommended"],
          ["450", "500", "Threshold met"],
          ["600", "600", "Above threshold"],
        ],
      },
      keyFacts: [
        { label: "DANR threshold", value: "500 people or equivalent, including exactly 500" },
        { label: "Collection classes", value: "I through IV, separate from treatment exams" },
      ],
      workedExample: "The station records 48,000 gallons in one day for 600 people. Step 1: Divide by 600 to obtain 80 gallons per person per day. Step 2: Check whether visitors and commercial customers contribute before using that value as a residential baseline.",
      takeaway: "Confirm the regulatory population basis separately from an operating estimate of per-person flow.",
      mistakes: [
        "Counting service connections as people",
        "Applying a pond credential to collection duties",
      ],
    },
    cards: [
      ["Who oversees South Dakota collection certification?", "DANR."],
      ["When does the stated population threshold apply?", "At 500 people or equivalent and above."],
      ["What does DANR recommend below the threshold?", "Voluntary certification."],
      ["How many collection classes are listed?", "Four, from Class I to Class IV."],
      ["What is the per-person flow calculation?", "Gallons per day divided by people served."],
      ["Why identify commercial contributors?", "Their volume can distort a household use estimate."],
    ],
    practice: [
      [
        "A South Dakota sewer system serves exactly 500 people. How does the DANR threshold apply?",
        "Certified collection coverage is required", "Voluntary coverage continues through 500", "The pond exam becomes the collection exam", "Only a drinking water operator is needed",
        "The published threshold includes systems serving exactly 500 people.", "e",
      ],
      [
        "A town has 420 residents and a confirmed equivalent population of 540. Which basis supports certification planning?",
        "The confirmed equivalent population of 540", "The permanent resident count of 420", "The number of residential water bills", "The number of sewer inspection routes",
        "The threshold includes equivalent population. Confirmed equivalent service exceeds 500.", "m",
      ],
      [
        "A town assigns a certified pond operator to supervise associated sewers. Which staffing evidence still needs review?",
        "Collection certification for the system", "The number of treatment pond cells", "The construction date of the last lagoon", "The annual volume of pond evaporation",
        "DANR treats pond operation and collection certification as separate matters.", "m",
      ],
      [
        "A service area delivers 63,000 gallons in one day for 700 people. What is the daily volume per person?",
        "90 gal/person", "70 gal/person", "110 gal/person", "9 gal/person",
        "Divide the daily total by the population served.", "e", "63000/700",
      ],
      [
        "A campground opens for the season and sewer flow per permanent resident rises. What should be checked before inferring more household use?",
        "Seasonal visitors and campground discharge", "The original pump installation year", "The town’s general property tax rate", "The nearest drinking water exam date",
        "The permanent population excludes visitors who may contribute flow to the same sewer.", "m",
      ],
      [
        "A supervisor uses measured gallons per resident to set a legal population equivalent. What additional basis is needed?",
        "DANR’s applicable determination", "The fastest pumping rate recorded this week", "A comparison with the largest town in the county", "A count of the facility’s certified operators",
        "An operational ratio does not establish the regulatory population equivalent.", "h",
      ],
    ],
    mock: [
      [
        "A settlement’s confirmed service and equivalent population are both 380. What does DANR recommend for its collection operators?",
        "Pursue voluntary certification", "Use a required Class IV credential", "Qualify through the pond exam", "Register under water distribution",
        "Below 500 people or equivalent, DANR recommends voluntary wastewater certification.", "e",
      ],
      [
        "A planning report cites 480 connected properties as proof that fewer than 500 people are served. What is missing?",
        "Service population and equivalent load", "The total number of manhole covers", "A breakdown of the pipe materials", "The number of office staff assigned",
        "One property may serve multiple people. Service connections do not establish the population threshold.", "m",
      ],
      [
        "A basin serving 800 people delivers 72,000 gallons daily, including 16,000 from a factory. What is the remaining daily flow per person?",
        "70 gal/person", "90 gal/person", "20 gal/person", "110 gal/person",
        "Remove the factory contribution before dividing the 56,000 remaining gallons by 800 people.", "m", "(72000-16000)/800",
      ],
      [
        "Two towns report similar household flow. One uses winter records and the other includes a summer festival. Which revision most improves the comparison?",
        "Match seasons and account for guest activity", "Use the highest single day in each town", "Compare pump nameplate capacity per person", "Replace actual population with property count",
        "Comparable seasons and occupancy reduce bias from weather and temporary demand.", "h",
      ],
    ],
    sources: [
      { title: "DANR Water & Wastewater Operator Certification FAQ, revised June 2, 2022", url: "https://danr.sd.gov/OfficeOfWater/OperatorCert/PDF/OpCert%20Summary.pdf" },
      { title: "Administrative Rules of South Dakota, Article 74:21, Water System Operators", url: "https://www.sdlegislature.gov/Rules/Administrative/27258" },
      { title: "DANR · Operator certification instructions and system ratings", url: "https://danr.sd.gov/OfficeOfWater/OperatorCert/default.aspx" },
      { title: "DANR · Exam application and qualifying operating duties", url: "https://danr.sd.gov/OfficeOfWater/OperatorCert/PDF/OpCertExamApp.pdf" },
    ],
  },
  VA: {
    lesson: {
      area: "local",
      title: "Virginia wastewater works and pump energy comparisons",
      summary: "Practice energy comparisons for Virginia sewer stations. The state’s wastewater works rules describe treatment authority. A separate statewide collection exam is unconfirmed.",
      objectives: [
        "Interpret Virginia license scope",
        "Calculate energy per unit of delivery",
        "Choose operating periods suitable for comparison",
      ],
      lesson: [
        "Virginia licenses wastewater works operators in Classes 1 through 4. Section 360 describes the treatment works each licensee may operate. For example, a Class 3 wastewater works license covers Class III and IV treatment works. These categories do not confirm a separate state collection examination. Check the scope of a network position with the employer and licensing board. The Class 2 scope includes Class II, III and IV treatment works. The number on an employer’s sewer job posting may instead refer to a local pay or duty level.",
        "A collection crew can help a utility control pumping costs by comparing the electrical energy needed to deliver a given volume. Read cumulative energy and flow totals at matching times. Subtract opening totals from closing totals and convert the delivered gallons to million gallons. Divide kilowatt-hours by that volume to obtain energy intensity.",
        "Compare periods at similar lift and operating conditions. A higher receiving water elevation can increase required pumping head. More electricity in a rainy month may simply reflect greater volume delivered. Check whether lighting or other equipment shares the energy meter before attributing a change to pump condition. Use observed differences to request a focused performance review.",
      ],
      topics: [
        { heading: "Read the license scope", points: [
          "Under 18VAC160-30-360, a Class 2 wastewater works license covers Class II, III and IV treatment works. Confirm which duties the position actually assigns.",
          "If the employer uses a numbered collection job level, ask whether it describes pay, operating responsibilities or a required credential.",
        ] },
        { heading: "Compare equivalent deliveries", points: [
          "Subtract opening readings from closing readings for both electricity and pumped volume. Match meter boundaries and dates.",
          "Review static lift, discharge pressure and shared building loads before concluding that a pump has lost efficiency.",
        ] },
      ],
      formulas: [{ name: "Energy intensity", formula: "kWh consumed ÷ million gallons delivered",
        note: "Divide gallons by 1,000,000 first. Use energy consumed, not the bill in dollars." }],
      table: {
        title: "Example of equal intensity at different volumes",
        columns: ["Period", "Electricity", "Volume", "kWh per MG"],
        rows: [
          ["Dry", "180 kWh", "0.30 MG", "600"],
          ["Wet", "270 kWh", "0.45 MG", "600"],
          ["Same lift, higher use per MG", "315 kWh", "0.45 MG", "700"],
        ],
      },
      keyFacts: [
        { label: "Class scope", value: "18VAC160-30-360 addresses wastewater works" },
        { label: "Energy intensity", value: "Kilowatt-hours consumed per million gallons delivered" },
      ],
      workedExample: "A station uses 180 kWh to deliver 300,000 gallons. Step 1: Convert the volume to 0.30 million gallons. Step 2: Divide 180 by 0.30 for 600 kWh per million gallons, then compare with a period at similar lift.",
      takeaway: "Use the applicable treatment license scope for credential checks and measured delivery for energy comparisons.",
      mistakes: [
        "Confusing kW with kWh",
        "Comparing total bills when the pumped volumes differ",
      ],
    },
    cards: [
      ["Which regulation describes Virginia wastewater works license scope?", "18VAC160-30-360."],
      ["Which treatment works fall within Class 3 scope?", "Class III and IV treatment works."],
      ["What does kWh measure?", "Electrical energy consumed."],
      ["How are gallons converted to million gallons?", "Divide by one million."],
      ["Why compare periods with similar lift?", "Greater lift increases the energy required to move water."],
      ["How could shared electrical metering affect a comparison?", "Other loads may be attributed incorrectly to pumping."],
    ],
    practice: [
      [
        "Which treatment works fall within the Virginia Class 2 wastewater works license scope under section 360?",
        "Classes II, III and IV", "Classes I and II", "Classes III and IV", "Classes I through IV",
        "The Class 2 scope extends to treatment works of Classes II, III and IV.", "e",
      ],
      [
        "A Virginia training vendor maps each wastewater works license to a numbered sewer exam. Which evidence would support that claim?",
        "An official pairing of credentials", "Matching numbers in two training catalogs", "A wastewater works license application", "A treatment plant operating manual",
        "Section 360 describes treatment scopes. Matching numbers do not establish a collection exam correspondence.", "m",
      ],
      [
        "An electricity register rises from 12,480 to 12,730 kWh. How much energy was consumed?",
        "250 kWh", "350 kWh", "230 kWh", "150 kWh",
        "Subtract the opening cumulative reading from the closing reading.", "e", "12730-12480",
      ],
      [
        "A station consumes 320 kWh while moving 400,000 gallons. What is its energy intensity per million gallons?",
        "800 kWh/MG", "128 kWh/MG", "320 kWh/MG", "1,250 kWh/MG",
        "Convert 400,000 gallons to 0.4 MG and divide 320 by 0.4.", "m", "320/0.4",
      ],
      [
        "A receiving reservoir stands higher this week while the wet well level is similar. What operating variable could increase energy per gallon?",
        "Static lift", "Motor nameplate rating", "Pipe inside diameter", "Installed pump count",
        "A greater elevation difference increases static head and the work required per gallon.", "m",
      ],
      [
        "A station’s meter also serves a newly occupied maintenance building. How should the analyst assess pump performance?",
        "Separate the building load from pump energy", "Include the building as added pump efficiency loss", "Replace delivered volume with building area", "Compare total electricity charges without adjustment",
        "The shared meter includes a new load unrelated to hydraulic performance.", "h",
      ],
    ],
    mock: [
      [
        "A Class 3 Virginia wastewater works operator is assigned to a Class II treatment plant. Which question should a supervisor resolve?",
        "Whether another license class is required", "Whether Class II means two pumps are installed", "Whether Class 3 automatically becomes Class 2", "Whether the plant is a voluntary sewer program",
        "The stated Class 3 scope covers Class III and IV treatment works. Class II requires review before assignment.", "m",
      ],
      [
        "A pump station consumed 20% more energy while delivering 20% more volume. What happened to kWh per million gallons?",
        "It was unchanged", "It rose by 20%", "It fell by 20%", "It rose by 40%",
        "Increasing both numerator and denominator by the same factor leaves their ratio unchanged.", "m",
      ],
      [
        "A station delivers 0.75 MG at 600 kWh/MG. What energy use corresponds to that delivery?",
        "450 kWh", "800 kWh", "600 kWh", "750 kWh",
        "Multiply the volume in million gallons by energy per million gallons.", "e", "0.75*600",
      ],
      [
        "A new report divides a seven-day energy total by six days of delivered flow. What is the most defensible correction?",
        "Recalculate for the same dates", "Apply the previous year’s electricity tariff", "Remove the day with the highest energy use", "Convert the total from kWh to peak kW",
        "The energy and volume must describe the same operating period for the ratio to be meaningful.", "h",
      ],
    ],
    sources: [
      { title: "18VAC160-30, Operator Licensing Regulations", url: "https://law.lis.virginia.gov/admincodefull/title18/agency160/chapter30/" },
    ],
  },
  WA: {
    lesson: {
      area: "local",
      title: "Washington specialist decisions and station redundancy",
      summary: "Washington’s WWCPA specialist program is voluntary. Practice explaining the capacity left after a pump outage, including the assumptions that could change your answer.",
      objectives: [
        "Compare WWCPA routes",
        "Evaluate capacity during an outage",
        "Explain the assumptions in a recommendation",
      ],
      lesson: [
        "Washington’s Wastewater Collection Personnel Association (WWCPA) administers a voluntary certification program. Ecology’s treatment plant certification definition excludes collection systems. The association offers Specialist in Training and Specialists I through IV. The trainee and Specialist I routes use the Specialist I examination, with different qualification requirements. Specialist IV includes an oral examination. Specialist I allows one qualifying year of employment, or six months and 33 relevant classroom hours. The trainee provision accepts three qualifying months or 33 specialized hours. General education and examination conditions also apply.",
        "One way to practice explaining a supervisory decision is to review a station outage. Identify the largest unit, then ask what flow the remaining equipment can deliver together under the expected discharge conditions. Pumps sharing a force main can operate against greater resistance when running together. Their separate test rates may overstate the combined delivery.",
        "Compare a verified remaining capacity with the expected peak inflow. Express the difference in gallons per minute and state what could change the result. A positive hydraulic margin offers little protection if the remaining pumps share an unavailable power source. Include common dependencies, the latest performance evidence and the point at which the utility’s response plan calls for escalation.",
      ],
      topics: [
        { heading: "Select a specialist route", points: [
          "Specialist in Training and Specialist I share an exam. Their experience and training requirements differ. Check general education and all other conditions in Article 7.",
          "Specialist IV includes an oral exam. Practice stating a decision, the measurements behind it and when you would escalate.",
        ] },
        { heading: "Check remaining capacity", points: [
          "Use a verified combined flow at the expected head. Individual pump test rates may overstate delivery through a shared force main.",
          "Check shared power and control dependencies. Follow the response plan if capacity is inadequate, including when the available redundancy is uncertain.",
        ] },
      ],
      formulas: [{ name: "Remaining flow margin", formula: "Verified remaining delivery − expected peak inflow",
        note: "A negative result indicates a shortfall. Multiply the shortfall in gpm by the duration in minutes to estimate excess gallons." }],
      table: {
        title: "WWCPA alternatives for qualifying work and training",
        columns: ["Route", "Work pathway", "Alternative pathway"],
        rows: [
          ["Specialist in Training", "3 months of qualifying work", "33 hours of specialized training"],
          ["Specialist I", "1 year of qualifying work", "6 months plus 33 specialized hours"],
        ],
      },
      keyFacts: [
        { label: "Program", value: "Voluntary WWCPA Specialist in Training and Specialists I–IV" },
        { label: "Senior assessment", value: "Specialist IV requires an oral examination" },
      ],
      workedExample: "With the largest unit unavailable, a station delivers 840 gpm against an expected peak of 910 gpm. Step 1: Subtract 910 from 840 for a margin of −70 gpm. Step 2: Report the 70 gpm shortfall and the test conditions supporting it.",
      takeaway: "State the outage, evidence and margin before recommending the next action.",
      mistakes: [
        "Adding individual pump ratings as guaranteed delivery",
        "Overlooking common power and controls",
      ],
    },
    cards: [
      ["Who administers Washington’s voluntary collection specialist program?", "WWCPA."],
      ["Which assessment is specified for Specialist IV?", "An oral examination."],
      ["How can an applicant meet the trainee work or training component?", "Three months of qualifying employment or 33 hours of specialized training, subject to the remaining criteria."],
      ["What is the outage capacity question?", "How much can the available pumps deliver together under expected conditions?"],
      ["What is hydraulic margin?", "Available delivery minus expected inflow."],
      ["Give an example of a common dependency.", "Two pumps relying on the same power supply."],
    ],
    practice: [
      [
        "Which program should a Washington operator consult for the voluntary collection specialist credential?",
        "WWCPA’s certification program", "Ecology’s treatment plant program", "A public water treatment course", "A county septic installer program",
        "WWCPA sets the voluntary collection specialist requirements. Ecology’s treatment definition excludes collection systems.", "e",
      ],
      [
        "Which preparation task directly addresses the required Specialist IV assessment format?",
        "Practice explaining decisions aloud", "Complete a written vocabulary drill", "Memorize a treatment plant flow chart", "Submit a pump warranty application",
        "WWCPA specifies an oral assessment for Specialist IV. Explaining decisions is a useful rehearsal.", "e",
      ],
      [
        "An applicant has six months of qualifying collection employment and 33 classroom hours of relevant specialized training. Which Specialist I component does this combination address?",
        "The work and training alternative", "The general education equivalency review", "The Specialist I exam score requirement", "The senior oral examination component",
        "Section 7.2 allows half a year of qualifying employment plus 33 training hours as one experience route. Other requirements remain.", "m",
      ],
      [
        "The largest pump is unavailable. Remaining units deliver a tested 960 gpm together against 875 gpm inflow. What spare capacity remains?",
        "85 gpm", "95 gpm", "175 gpm", "1,835 gpm",
        "Subtract incoming flow from verified combined delivery.", "m", "960-875",
      ],
      [
        "Two pumps each delivered 500 gpm when tested alone. Why might they deliver less than 1,000 gpm together?",
        "Higher friction in the shared main", "A decrease in the pipe’s actual length", "A reduction in the total flow resistance", "A doubling of the installed pipe diameter",
        "Higher combined flow raises friction loss and can shift each pump to a lower individual delivery.", "m",
      ],
      [
        "A backup unit passes a hydraulic test but shares the failed unit’s electrical feeder. Which outage remains a concern?",
        "Loss of the shared feeder", "Failure of one pump impeller", "Damage to one pump casing", "Wear of one individual bearing",
        "A shared feeder can disable both units. A second pump protects against some mechanical failures but leaves that dependency.", "h",
      ],
    ],
    mock: [
      [
        "A WWCPA trainee candidate has no collection employment and 33 hours of qualifying specialized training. Which conclusion fits section 7.1?",
        "The training satisfies the trainee alternative", "The training fulfills the Specialist IV oral assessment", "The candidate has completed the Specialist I exam", "The candidate has earned an Ecology plant certificate",
        "The trainee route accepts specialized training as an alternative to three months of work. Education and examination requirements still apply.", "m",
      ],
      [
        "A Washington crew compares a new combined performance test with older individual pump ratings. Which evidence best supports an outage forecast?",
        "Combined output measured at expected head", "The sum of original nameplate capacities", "The highest historical reading for one unit", "The number of starts recorded in a week",
        "The combined test reflects interaction through shared piping and the expected head.", "m",
      ],
      [
        "With one pump down, inflow exceeds remaining delivery by 65 gpm for 40 minutes. What volume must be accommodated?",
        "2,600 gal", "1,050 gal", "1,625 gal", "3,900 gal",
        "Multiply the net accumulation rate by 40 minutes.", "m", "65*40",
      ],
      [
        "A presentation concludes a station is adequate based on a positive dry-weather margin. Which question tests the conclusion under storm conditions?",
        "Can remaining pumps meet peak inflow?", "How many months ago was the pump station painted?", "What does station lighting cost each month?", "How many years has the town owned the station?",
        "A dry-weather margin may disappear when inflow rises. Peak conditions are essential to the outage assessment.", "h",
      ],
    ],
    sources: [
      { title: "Certification information, Operating Experience", url: "https://ecology.wa.gov/regulations-permits/permits-certifications/wastewater-operator-certification/certification-information" },
      { title: "WWCPA Articles of Incorporation & By-Laws", url: "https://www.wastewatercpa.com/articles.html" },
      { title: "Washington RCW 70A.212.020 · Plant and collection definitions", url: "https://app.leg.wa.gov/RCW/default.aspx?cite=70A.212.020" },
    ],
  },
  WV: {
    lesson: {
      area: "local",
      title: "West Virginia Class C coverage and alarm follow-up",
      summary: "West Virginia Class C covers collection facilities upstream of treatment. Check continuous operator coverage and document the alarm timeline through verified recovery.",
      objectives: [
        "Identify certified Class C coverage",
        "Separate on-call duty from site visits",
        "Reconstruct an alarm response",
      ],
      lesson: [
        "West Virginia calls the former 1C collection credential Class C. It covers collection facilities upstream of treatment. Under 64CSR5, operators of a Class C system must be certified by the Bureau for Public Health Commissioner. A Class C or Class I or higher wastewater operator may provide coverage. Class C is a separate credential. Applicants seeking Class I begin with operator-in-training status. Table 64-5B identifies the Class C course and exam. Maintain records of who covered each period and flag gaps between one operator’s on-call assignment and the next.",
        "Section 5.6.3 requires qualified coverage on call around the clock and an adequate number of site visits to ensure proper operation under the discharge permit. The rule does not turn acknowledgment of an alarm into a site visit. Review the coverage schedule and actual visits together.",
        "Consider a station level alert received after hours. Record when the condition began, when the message reached the operator, when it was acknowledged and when recovery was verified. Follow the utility’s response and notification procedures. A stale reading can appear reassuring after communications fail. Compare the last valid update with independent records and carry open findings into the next handoff.",
      ],
      topics: [
        { heading: "Verify coverage under 64CSR5", points: [
          "Table 64-5B lists a high school diploma or GED, an approved course and passage of the Class C exam. It lists no prior experience for Class C. Applicants seeking Class I start with operator-in-training status.",
          "Check the schedule for a Class C, Class I or higher operator on call at all times. Section 5.6.3 also requires enough site visits to ensure proper operation under the permit.",
        ] },
        { heading: "Separate message receipt from recovery", points: [
          "Compare timestamps from the station, dispatch and operator on the same clock. A slow relay of the message needs a different investigation from a delay after receipt.",
          "Record the actual finding and next action under the response plan. Acknowledgment alone proves neither a site visit nor recovery.",
        ] },
      ],
      formulas: [{ name: "Acknowledgment delay after receipt", formula: "Acknowledgment time − message receipt time",
        note: "Measure transmission time separately from the first recorded condition to receipt." }],
      table: {
        title: "Example station log with synchronized clocks",
        columns: ["Event", "Local time", "What it establishes"],
        rows: [
          ["High level first logged", "21:02", "Condition recorded"],
          ["Message delivered", "21:09", "7 minutes to transmit"],
          ["Operator acknowledges", "21:12", "3 minutes from delivery"],
          ["Current level verified normal", "21:28", "Recovery confirmed by this time"],
        ],
      },
      keyFacts: [
        { label: "Authority", value: "Bureau for Public Health Commissioner under 64CSR5" },
        { label: "Class C coverage", value: "Class C or Class I and higher wastewater operators" },
      ],
      workedExample: "A high-level signal begins at 21:02, arrives at 21:09 and is acknowledged at 21:12. Step 1: Separate seven minutes of transmission delay from three minutes to acknowledge. Step 2: Seek a later observation confirming the station recovered.",
      takeaway: "A complete coverage record connects certified responsibility to actual observations and follow-up.",
      mistakes: [
        "Counting a received message as a completed inspection",
        "Treating Class C as the first of four collection grades",
      ],
    },
    cards: [
      ["What did West Virginia previously call Class C?", "1C."],
      ["Who certifies Class C system operators?", "The Bureau for Public Health Commissioner."],
      ["Which wastewater operators can cover a Class C system?", "Class C or Class I and higher operators."],
      ["What does section 5.6.3 require in addition to on-call coverage?", "Adequate site visits for proper operation under the permit."],
      ["What is transmission delay?", "Time between the originating event and receipt of its message."],
      ["What does an acknowledgment establish?", "Someone acknowledged the signal. Recovery needs separate evidence."],
    ],
    practice: [
      [
        "An old West Virginia roster shows a collection certificate labeled 1C. Which current designation should the reviewer investigate?",
        "Class C", "Class I", "Class S", "Class H",
        "Section 3.9 identifies Class C as the successor designation to 1C.", "e",
      ],
      [
        "Which office certifies people operating a West Virginia Class C wastewater system?",
        "Bureau for Public Health Commissioner", "Public Service Commission rate office", "County public works purchasing division", "Department of Agriculture inspection office",
        "Section 5.1 assigns Class C operator certification to the Commissioner.", "e",
      ],
      [
        "A qualified Class II wastewater operator is available to cover a Class C system. How does section 5.6.3 treat the operator’s class?",
        "It falls within Class I or higher", "It limits the operator to Class H", "It requires a new Class C examination", "It qualifies as an uncertified trainee",
        "The coverage rule permits Class C or Class I and higher wastewater operators.", "m",
      ],
      [
        "An operator is on call around the clock but makes no visits to the system. Which part of the Class C coverage provision needs attention?",
        "Adequate on-site visits", "Monthly testing of every private lateral", "An annual change of credential class", "A fixed two-hour inspection interval",
        "Section 5.6.3 also calls for adequate on-site visits consistent with proper operation under the permit.", "m",
      ],
      [
        "A station logs an alert at 02:15, delivers it at 02:23 and receives acknowledgment at 02:26. What was the transmission delay?",
        "8 minutes", "3 minutes", "11 minutes", "15 minutes",
        "Transmission ends at receipt. The following three minutes belong to acknowledgment time.", "m", "23-15",
      ],
      [
        "The screen shows a normal level, but its last update predates the alarm. What evidence should guide the current assessment?",
        "A fresh, independently confirmed level", "The color of the stale status symbol", "The operator’s acknowledgment timestamp", "The first reading from the prior week",
        "A normal historical value cannot demonstrate recovery. Obtain a current observation through the utility’s procedures.", "h",
      ],
    ],
    mock: [
      [
        "Which education and testing combination appears for the Class C route in West Virginia’s Table 64-5B?",
        "Class C course and Class C examination", "Class H course and Class S examination", "Class I treatment course and Class II exam", "Advanced designation course and oral review",
        "Table 64-5B specifies the Class C course and exam for this separate credential.", "m",
      ],
      [
        "A supervisor proposes a collection ladder from C through four treatment classes. Which statement correctly describes the relationship?",
        "Class C is separate from the sequential I–IV route", "Class C is the second step after Class I treatment", "Class C replaces Class IV treatment certification", "Class C advances directly to Class II treatment",
        "Section 6.3 separates Class C from the treatment sequence. A Class C holder seeking Class I begins with an OIT application.", "m",
      ],
      [
        "An alert starts at 23:52 and recovery is confirmed at 00:14 the next day. What interval should the event log show?",
        "22 minutes", "38 minutes", "14 minutes", "52 minutes",
        "There are eight minutes to midnight and fourteen more to confirmation.", "m", "8+14",
      ],
      [
        "A duty schedule runs from Friday 18:00 through Sunday 22:00. The next assignment begins Monday at 06:00. Which defect should the chief operator correct?",
        "An eight-hour on-call gap", "An overlap between weekend shifts", "An excessive number of daytime visits", "A six-hour on-call gap",
        "The uncovered period spans two hours before midnight and six after it. Section 5.6.3 requires continuous on-call coverage.", "h",
      ],
    ],
    sources: [
      { title: "64CSR5, Wastewater Systems and Operators, effective March 27, 2024", url: "https://apps.sos.wv.gov/adlaw/csr/readfile.aspx?DocId=57052&Format=PDF" },
    ],
  },
  WY: {
    lesson: {
      area: "local",
      title: "Wyoming sewer specialists and winter pipe profiles",
      summary: "Wyoming DEQ offers Level 1 and Level 2 collection exams. Match your duties to the right pathway and learn to read winter cover from a surveyed pipe profile.",
      objectives: [
        "Distinguish collection and lagoon exam routes",
        "Calculate cover from a surveyed profile",
        "Separate a shallow reach from a confirmed freeze",
      ],
      lesson: [
        "Wyoming DEQ directs operators specializing in mains, manholes, lift stations and pumps to the Collection System pathway. Start with Level 1. The series also includes Level 2. For a town where the same operator runs a lagoon and the collection network, review DEQ’s Lagoon System option. Confirm the facility and duties before registering. A work record that separates network maintenance from lagoon operation helps DEQ understand which pathway matches a mixed assignment.",
        "After repeated winter service complaints, a supervisor compares pipe profiles along a road. The invert is the inside bottom of the pipe. To find the elevation of the outside top, add the inside diameter and the thickness of the top wall to the invert elevation. Convert inches to feet first. Subtract the outside top elevation from the finished surface at the same location.",
        "A newly graded ditch can reduce cover even when the sewer stays in its original position. Compare current survey data with construction records, checking that both use the same elevation reference. Shallow cover is a reason to examine exposure. A blockage, low flow or other condition may also explain a winter complaint.",
      ],
      topics: [
        { heading: "Confirm your pathway", points: [
          "Start with Level 1 for specialist work on collection mains, manholes, lift stations and pumps.",
          "For a mixed assignment, separate the time spent operating a lagoon from network duties. Ask DEQ whether the Lagoon System option fits.",
        ] },
        { heading: "Use the current ground surface", points: [
          "Confirm that pipe and surface elevations share a datum and station. Add the inside diameter and top wall thickness to the invert to locate the outside top.",
          "Check for changes in ditch depth or grading. Reduced cover justifies a closer look, but only field evidence can distinguish ice from another obstruction.",
        ] },
      ],
      formulas: [{ name: "Cover in feet", formula: "Ground elevation − invert elevation − (inside diameter + top wall thickness) ÷ 12",
        note: "This form uses elevations in feet and pipe dimensions in inches. Include the top wall once." }],
      table: {
        title: "Example with the pipe unchanged after grading",
        columns: ["Survey", "Surface elevation", "Outside top", "Cover"],
        rows: [
          ["Before", "6,126.00 ft", "6,121.75 ft", "4.25 ft"],
          ["After", "6,125.00 ft", "6,121.75 ft", "3.25 ft"],
        ],
      },
      keyFacts: [
        { label: "Specialist route", value: "Wyoming DEQ Collection Systems Levels 1 and 2" },
        { label: "Cover", value: "Vertical distance from finished surface to the outside top of the pipe" },
      ],
      workedExample: "The invert is 6,120 feet, inside diameter 18 inches and top wall three inches. Ground elevation is 6,126 feet. Step 1: Add 21 ÷ 12 = 1.75 feet to the invert. Step 2: Subtract 6,121.75 from 6,126 to obtain 4.25 feet of cover.",
      takeaway: "Match the exam route to actual operating duties and measure cover to the outside top of the pipe.",
      mistakes: [
        "Using depth to invert as cover",
        "Comparing elevations from different survey references",
      ],
    },
    cards: [
      ["Which exam starts Wyoming’s sewer specialist route?", "Level 1 Collection System."],
      ["When should the Lagoon System route be checked?", "When duties include both lagoon operation and the sewer network."],
      ["What is the invert?", "The inside bottom of a pipe."],
      ["Where does soil cover end?", "At the exterior top of the pipe."],
      ["Why check a survey datum?", "Elevations must use a common reference before subtraction."],
      ["Why inspect a regraded ditch profile?", "Surface lowering can reduce soil cover above an unchanged pipe."],
    ],
    practice: [
      [
        "A Wyoming operator works on sewer mains and pump stations and has no plant duties. Which exam begins the relevant series?",
        "Level 1 Collection System", "Level 1 Wastewater Treatment", "Lagoon System", "Level 2 Collection System",
        "DEQ identifies Level 1 Collection System as the starting exam for network specialists.", "e",
      ],
      [
        "An operator’s duties expand to include the town’s treatment lagoon alongside its sewer network. Which exam description deserves review?",
        "Lagoon System", "Water Distribution Level 1", "Mechanical Plant Level 4", "Water Treatment Level 2",
        "DEQ describes a lagoon route for operators who cover the lagoon and associated network.", "m",
      ],
      [
        "What additional dimension is needed to reach the outside pipe top from the invert and inside diameter?",
        "Top wall thickness", "Full pipe circumference", "Bottom bedding depth", "Trench base width",
        "The inside diameter reaches the interior crown. The upper wall extends above it.", "e",
      ],
      [
        "The outside pipe top is at elevation 5,803.5 ft and ground is at 5,809 ft. What is the soil cover?",
        "5.5 ft", "6.5 ft", "4.5 ft", "7.5 ft",
        "Subtract the exterior top elevation from the ground elevation at that point.", "m", "5809-5803.5",
      ],
      [
        "A road project lowers a ditch 14 inches while the sewer stays fixed. What happens to cover at the crossing?",
        "It decreases by 14 inches", "It increases by 14 inches", "It decreases by 7 inches", "It remains unchanged",
        "The surface moves closer to the exterior pipe top by the same amount.", "m",
      ],
      [
        "An old plan uses a local benchmark and the current survey uses a different datum. What should precede any cover calculation?",
        "Transform elevations to a common reference", "Round both elevations to the nearest foot", "Replace the invert with a pipe length", "Average the two survey elevations",
        "A reference offset can create a false cover difference even if the pipe never moved.", "h",
      ],
    ],
    mock: [
      [
        "A training list offers four Wyoming collection levels because the mechanical plant pathway has four. Which correction fits DEQ guidance?",
        "List two levels in the collection series", "Retain four levels for every sewer crew", "Replace collection with plant certification", "Assign a lagoon level to every station",
        "Wyoming identifies Levels 1 and 2 for collection specialists. Mechanical plant levels describe different work.", "m",
      ],
      [
        "A pipe has a 24-inch inside diameter and a 3-inch top wall. How far above the invert is its outside top?",
        "2.25 ft", "2.00 ft", "2.50 ft", "1.75 ft",
        "The inside diameter plus one upper wall equals 27 inches. Divide by 12 to obtain feet.", "m", "(24+3)/12",
      ],
      [
        "A complaint recurs during cold weeks at the shallowest surveyed point. What would support a freeze diagnosis most directly?",
        "Documented ice at the affected location", "The construction year of the upstream main", "The nearest treatment plant’s exam level", "The number of previous calls that month",
        "A shallow profile and seasonal pattern suggest exposure. Direct observations distinguish ice from other restrictions.", "m",
      ],
      [
        "At point A, ground elevation is 6,204 ft and outside pipe top is 6,198 ft. At B, the corresponding elevations are 6,199 and 6,195 ft. What is the difference in cover between these sites?",
        "2 ft", "3 ft", "5 ft", "6 ft",
        "Cover is six feet at A and four at B. Compare the local differences, even when both ground and pipe elevations change.", "h", "(6204-6198)-(6199-6195)",
      ],
    ],
    sources: [
      { title: "Wyoming DEQ, Collection System Exams", url: "https://deq.wyoming.gov/water-quality/water-wastewater/operator-certification/exams/study-materials/collection-system-exams/" },
      { title: "Wyoming DEQ exam selection", url: "https://deq.wyoming.gov/water-quality/water-wastewater/operator-certification/exams/" },
    ],
  },
};
