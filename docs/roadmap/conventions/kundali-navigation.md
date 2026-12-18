# Which Kundali should I open?

Product recommendation for [PRD-47 §2.1a](../prds/47-kundali-precision-and-charts.md) · 18 December 2026. Pending design approval. The analysis, browser prototype and tracking plan do not change production UI, start collection or clear any precision gate.

## Decision

Use three named shortcuts and a fixed **All** button under **Chart**. On first direct Chart entry show **Lagna (D1)**. Chandra connects the birth Moon to daily guidance. Chalit answers the comparison question “Why is a graha in another house?” without changing a birth sign. This gives each shortcut a distinct purpose. Surya remains one tap from its Overview entry and two taps from Chart. Test whether losing its current one-tap position creates friction. No chart popularity ranking exists yet.

| Control tested | Switch to Chandra | Find a chart outside the first three | Cost |
| --- | --- | --- | --- |
| Picker only | Open, then choose | Same predictable path with descriptions | Every comparison requires two taps each way |
| Scroll only | One tap if visible | Scroll until discovered, then tap | Previous position and text size affect findability. The people and section rows already scroll |
| **Three shortcuts + All** | **One tap** | **All → named choice with explanation** | One fewer direct slot than some wide phones can fit. The third shortcut needs evidence |

The English browser prototype tested all seven options at 320 and 390 CSS px with regular and 1.3× control text. All three shortcuts and All fitted at both sizes. Four of seven scroll-only choices were fully visible at 320 with enlarged labels. These are layout checks. They do not establish preference, task success or native accessibility.

Use [Apple’s segmented-control guidance](https://developer.apple.com/design/human-interface-guidelines/segmented-controls) to keep the choice set small and the **All** action separate from the selections. Follow [Android’s touch-target guidance](https://developer.android.com/guide/topics/ui/accessibility/apps) with 48 dp interactive areas. All stays pinned when localised labels need horizontal overflow. Reveal the selected shortcut on entry and resize. No truncation, extra rows, auto-sorting or swipe-only destinations. Keep focus visible, announce the selected chart and restore focus on dismiss. The active chart’s full title remains above the figure even when it comes from All. The sheet scrolls vertically and checks the actual choice. Dismiss, reselect and Android Back leave the selection intact.

## Information architecture

| Level | Order and behaviour | Why |
| --- | --- | --- |
| Person | Active saved name or date fallback, other people, fixed Add. Full details only in the picker | Separate the person from the chart. Successful changes return to Overview, clear temporary comparisons and reset to D1. A failed save or switch preserves the prior result |
| Result | **Overview → Chart → Gochar → Dasha → Grahas** | Start with meaning, then evidence. Put today’s transits beside the chart and the longer period. Grahas has a contextual entry inside Chart. Keep its own tab for direct access |
| Chart | **Lagna → Chandra → Chalit** and **All** | Stable access to the birth chart, Moon view and house comparison. No automatic reordering from recent taps |
| All · Birth chart | Lagna (D1), Chandra, Surya | Three different origins applied to the same natal positions |
| All · Compare | Bhav Chalit, Sudarshan Chakra | Compare house systems or compare the three origins. Keep a direct Sudarshan entry under the chart |
| All · Divisional charts | Navamsa (D9), Dashamsa (D10) after verification | A separate chart with its own rising sign. Only show independently approved divisions. Keep unverified options out of production |
| Display | North, South, List. Separate dated Gochar overlay on supported birth views | Display choices change presentation. A transit layer changes the date basis. Neither is a Kundali type |

Gochar’s third position is a testable daily-use hypothesis. Dasha stays adjacent so people can check the period behind a transit. Moving Grahas from third to fifth risks hiding it at large text sizes. Preserve its direct placement entry, including from the nine-graha summary if available. Measure combined access from both paths. Do not move Grahas solely because another feature is ready.

## Entry points and return paths

| Surface | Intended journey | Regression to prevent |
| --- | --- | --- |
| Home, Panchang → Jyotish | Keep the existing Jyotish landing. Open birth form or saved Overview as appropriate | A landing visit or an edit is not a generated chart |
| Overview | Preserve the sign explanations. Offer matching **View chart** links inside Lagna, birth Moon and birth Sun details. Keep Today, current Dasha, report, birth-time review and name tools in context | A Sun link must open Surya, never change the Moon-based Rashifal. A linked view must bypass any intermediate Lagna impression |
| Chart | Preserve the active origin and layout while changing a supported view. A normal tab switch returns to that person’s last compatible chart. Fresh entry starts on Lagna. Preserve the natal-only sharing warning and name the actual export | No stale profile data, stale overlay, silent change to report basis or accidental D1 content inside a division |
| Chalit | Show changed houses first and unchanged grahas below. Explain an all-unchanged chart. Tap for both house numbers, life areas, the precise birth sign and why the boundary differs. Offer all twelve houses | Never infer a change in dignity or suggest a remedy from a house difference alone |
| Gochar | Separate Today, nine transits and seven days. The Moon comparison opens Chandra with the dated layer. A generic chart link preserves a compatible origin, otherwise explain the Moon fallback. Preserve the independent Gochar route | Keep Gochar off unsupported views. Restore the caller, layer, house and scroll position after a nested visit |
| Dasha, Grahas, report and practice | Keep the full Dasha timeline and guide, the nine birth placements and reference entries, the warned report and the existing focused practice sheet. Back returns to the caller | Preserve age and editorial gates, destination and return path. Do not count opening a practice as finishing one |
| Rashifal, Guna Milan, Namkaran | Keep their own entry points and purposes | They are separate tasks, not choices in the chart selector |

The interactive review models selection and representative paths using synthetic profiles. The table defines integration requirements beyond the mockup. Existing [screen](../../../mobile/src/screens/KundaliScreen.tsx), [chart controls](../../../mobile/src/components/KundaliChartViews.tsx), [Gochar](../../../mobile/src/components/KundaliGochar.tsx) and [navigation](../../../mobile/src/navigation/PanchangStackNavigator.tsx) remain authoritative until approval.

## Measurement contract for implementation

[Current navigation](../../../mobile/App.tsx) sends the focused route name. Chart, result tab and Gochar subview changes are local state. A separate Gochar route, DashaGuide, GrahaReference and KundaliReport are destinations, not counters for the equivalent tab. The December route audit established reach only. Never infer preference from missing events, automatic defaults or publication order.

Proposed event name `kundali_ui` with a closed `action` enum below. Use the existing top-level route and app metadata. Keep navigation-tab semantics separate from `result_tab`. Label each event with a fixed `variant` identifying the tested configuration. Version the contract. Only allow finite values for the named fields. No names, person IDs, profile counts, age, birth inputs, signs, grahas, house numbers, chart outputs, practice content, search text, route params or exact device dimensions. Use existing anonymous install identity only. The prototype’s local trace illustrates actions and sends nothing.

| Action | When to record | Dimensions beyond variant |
| --- | --- | --- |
| `entry`, `result_ready` | Landing action and first successfully resolved, focused result separately. Save failure and cancellation cannot produce a fresh result | Entry surface and form, saved or generated path |
| `people_open`, `profile_change` | Picker opens, then a different selection finishes | Success or failure only |
| `tab_select`, `tab_shown` | Deliberate tap, then the visible result. Exclude re-taps and re-renders | Result tab, prior tab, source |
| `control_seen` | Once per focused selector entry and surface after layout. Record fully visible options initially and newly revealed options after scrolling settles | Surface, fixed option-set mask and compact or regular width band |
| `picker_open`, `picker_closed` | Visible sheet, then exactly one terminal result | Prior chart, chosen, same or dismissed |
| `chart_select`, `chart_shown` | A different chart was requested, then its first visible usable render. A superseded, failed or stale request gets no shown event | Chart, prior chart, source, slot, bounded tap-to-display delay bucket |
| `chart_detail`, `chart_exit` | First detail interaction, then one exit on switch, profile replacement, blur or background | Chart, interaction kind only, foreground dwell bucket and exit reason |
| `layout`, `overlay` | Committed display change or layer toggle | Chart, North/South/List or on/off |
| `destination_open` | Actual focused destination after a link | Source surface and fixed destination such as report, reference, guide, practice or transit detail |

Define chart IDs as `lagna`, `chandra`, `surya`, `chalit`, `sudarshan`, `d9` and `d10`. Map internal Moon and Sun origins explicitly. Use `quick`, `sheet`, `scroll`, `link`, `default`, `restored`, `profile_reset` and `back` as distinct sources. Only the first three count for comparing selector choices. Measure contextual links separately. The default, restore and Back paths can produce a shown event only. Ignore retries and duplicate deliveries in install-level reach. Measure dwell with a foreground clock and exclude hidden time. Never emit per render, per scroll frame or on a calculation tick.

Before rollout, update the [server taxonomy](../../../backend/src/lib/eventTaxonomy.ts), [client taxonomy](../../../mobile/src/analytics/eventsPure.ts) and [metrics contract](../../../backend/docs/metrics/events.md) together. Validate event-specific enum values on both sides. Ship server support first. Test old clients, unknown values, rejected batches, duplicate delivery, offline recovery, app background, person change during selection, cancellation, Back and a full queue. Check queue writes and input latency on low-end Android. No new analytics SDK.

## How to decide after launch

| Decision | Primary evidence | Bias or guardrail |
| --- | --- | --- |
| Which chart is actively chosen? | For each chart, distinct installs with a successful direct choice divided by distinct installs exposed to the selector with that option available. Report numerator and denominator, contextual use and repeat days separately | Count a direct choice once per install per option per period. Include only a matching shown result. A default Lagna opening is reach, not preference |
| Is a position hiding demand? | Successful direct choices per install actually shown that option, by slot and surface. Compare the same option at equal visibility across stable variants | A sheet visitor is self-selected. Never rank shortcut taps against sheet taps alone |
| Is switching easier? | Among all eligible Chart entrants, proportion making a direct switch followed by a detail or at least 10 foreground seconds on the chosen view | Also report fast comparisons, picker dismissals, immediate reversals within 3 seconds, render failures and time to display. Short visits can be intentional |
| Is the result order helping? | Reach of each destination per eligible result install, plus access from contextual links and distinct-day repeats | Protect Grahas and Dasha discovery, report access and the return journey. Standalone Gochar and the overlay remain separate |
| Is there repeat utility? | Among deliberate selectors with seven full days of follow-up, share choosing the same chart on a later day within seven days | Exclude incomplete cohorts. Count installs, never claim people or family members |

1. Establish a baseline on the current UI with source-aware events. Check event coverage by supported build and platform. Use complete IST days, allow offline uploads to settle and report missing observations.
2. Run moderated tasks first with both new and returning readers, including Hindi, compact screens, enlarged text and assistive navigation. Ask them to find the birth Moon, compare a house, locate Surya without hints, return to Lagna and start a transit comparison. Observe wrong turns and completion. Do not label automated preview taps as user research.
3. Keep the rest of the UI fixed. Assign eligible installs once to **Lagna / Chandra / Surya / All** or **Lagna / Chandra / Chalit / All**. Keep the same All sheet and direct links in both arms. Use the same two eligible charts in both arms. Compare the overall switch-and-engage rate above, individual chart reach, repeat choice and loss of access to the displaced option.
4. Evaluate the result order in a separate test against **Overview / Chart / Grahas / Dasha / Gochar**. Use engaged Gochar reach per eligible result install and protect combined Grahas access. Do not change both order and selector during this test.
5. Before seeing results, set the smallest worthwhile benefit and tolerable guardrail losses from baseline, then calculate required installs per arm. Use at least two complete weekly cycles plus the full repeat window. Report absolute differences and 95% intervals. Promote only if the interval supports a worthwhile gain and guardrails hold. With low volume or inconclusive evidence, retain the established order and continue qualitative tests. Never auto-shuffle the controls. Reassess D9 and D10 only after precision and editorial clearance.
