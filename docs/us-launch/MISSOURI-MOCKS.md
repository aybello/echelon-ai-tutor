# Missouri operator exam transition

The [Missouri Department of Natural Resources exam table](https://dnr.mo.gov/water/business-industry-other-entities/professional-certifications-training/drinking-wastewater-operator/exams) lists 11 standardized exams starting January 1, 2027. The department specifies 100 scored questions plus 10 unscored questions mixed through the exam. Echelon applies the change at midnight in Missouri, 06:00 UTC on January 1. The three-hour timer and 70% practice target are Echelon settings. Candidates should follow their testing instructions for official timing and passing requirements.

The [dated catalogue records](../../shared/usExamResearch.ts) control the grade names and which courses qualify. The four existing independent Missouri courses remain accessible. The switch excludes concentrated animal feeding operations (CAFO), voluntary wastewater collection certificates and Class I distribution.

## Grade and subject checks

The 2025 WPI outlines linked from the department’s table were checked on December 20, 2026. Each grade below links to its outline. Page 4 gives the topic counts for the 100 scored items. Add `?country=US&state=MO` to each mock path for the Missouri form. A course URL without that state selection keeps its existing format.

### Drinking water treatment

| Missouri | WPI | Path | Processes | Lab | Equipment | Source water | Safety and administration |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [D](https://gowpi.org/wp-content/uploads/2025/06/Water-Treatment-Class-1.pdf) | I | `/us-class1-water-mock` | 31 | 16 | 26 | 15 | 12 |
| [C](https://gowpi.org/wp-content/uploads/2025/06/Water-Treatment-Class-2.pdf) | II | `/wpi-class2-water-mock` | 32 | 16 | 24 | 15 | 13 |
| [B](https://gowpi.org/wp-content/uploads/2025/06/Water-Treatment-Class-3.pdf) | III | `/wpi-class3-water-mock` | 33 | 16 | 23 | 15 | 13 |
| [A](https://gowpi.org/wp-content/uploads/2025/06/Water-Treatment-Class-4.pdf) | IV | `/wpi-class4-water-mock` | 35 | 17 | 20 | 14 | 14 |

### Water distribution

| Missouri | WPI | Path | Components | Equipment | Water quality and lab | Safety and administration |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| [System 1](https://gowpi.org/wp-content/uploads/2025/06/WaterDistribution-%E2%80%93-Class-2.pdf) | II | `/wpi-class2-water-dist-mock` | 32 | 28 | 20 | 20 |
| [System 2](https://gowpi.org/wp-content/uploads/2025/06/WaterDistribution-%E2%80%93-Class-3.pdf) | III | `/wpi-class3-water-dist-mock` | 23 | 25 | 25 | 27 |
| [System 3](https://gowpi.org/wp-content/uploads/2025/06/WaterDistribution-%E2%80%93-Class-4.pdf) | IV | `/wpi-class4-water-dist-mock` | 23 | 21 | 30 | 26 |

### Wastewater treatment

| Missouri | WPI | Path | Equipment | Processes | Lab | Safety and administration |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| [D](https://gowpi.org/wp-content/uploads/2025/06/WastewaterTreatment-%E2%80%93-Class-1.pdf) | I | `/wpi-class1-wastewater-mock` | 39 | 38 | 10 | 13 |
| [C](https://gowpi.org/wp-content/uploads/2025/06/WastewaterTreatment-%E2%80%93-Class-2.pdf) | II | `/wpi-class2-wastewater-mock` | 37 | 40 | 10 | 13 |
| [B](https://gowpi.org/wp-content/uploads/2025/06/WastewaterTreatment-%E2%80%93-Class-3.pdf) | III | `/wpi-class3-wastewater-mock` | 30 | 40 | 15 | 15 |
| [A](https://gowpi.org/wp-content/uploads/2025/06/WastewaterTreatment-%E2%80%93-Class-4.pdf) | IV | `/wpi-class4-wastewater-mock` | 28 | 42 | 15 | 15 |

## Release checks for Manus

1. Use an isolated test clock on both the server and client. Compare `/us/courses?state=MO` immediately before and at the switch. Expect four independent practice options throughout and 11 additional grade options from the switch. Verify the displayed pass, currency and local grade before checkout. Existing product and access rules still apply.
2. Use an entitled test learner to open each course through the catalogue, practice and mock links. Check that guest sign-in and purchase return preserve the selected grade. Validate the deployed question pools with the exact module labels, including both names for water quality and laboratory analysis. No bank import or schema change is included.
3. Verify 110 unique questions in each mock. The [drinking water targets](../../shared/missouriWaterMock.ts) and [wastewater outline](../../shared/usWastewaterOutline.ts) set topic totals. Where the bank enables a reviewed 2025 blueprint, the existing selector also enforces its recall and calculation counts. Topic counts alone do not certify cognitive difficulty or calculation coverage.
4. Test saving and resuming on the original URL. Check that the generic and Missouri forms keep separate answers and deadlines. Validate that a time change cannot regrade an existing attempt. Confirm 69 correct falls short even with the ten extras correct, and 70 correct meets the practice target even with all ten extras blank.
5. In review, confirm only the 100 scored items contribute to results, history and readiness. Check distribution System 3 with long explanations, as the server can make a second draw to keep a complete review within the session size limit. Insufficient topic coverage should stop that form before an attempt starts.

Keep signed-session verification available for previously issued attempts when rolling back any new entry point. The grade format is part of the signed attempt.
