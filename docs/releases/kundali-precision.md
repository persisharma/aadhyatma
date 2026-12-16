# Kundali and Panchang precision — unreleased

Vedansh now calculates the Lahiri offset at the exact time of birth or calendar event. Saved birth details stay the same. Reopening a chart can change a sign, house, nakshatra or pada near a boundary. Naming sounds, matching, personal guidance and report dates can follow those changes. A small change in Moon position can shift a Dasha date by days. For example, one regression chart’s Rahu Antardasha now ends on 16 May 2028 instead of 14 May.

The calculation now uses a more precise model of precession and more terms in the Earth and Saturn orbits. Signs use the full longitude before display rounding, even during retrograde motion. For 3 November 1966 at 11:45 IST, Saturn is in Meena. Calculations can still differ within the minute of a sign change. On 29 March 2025, the calculated crossing into Meena is at 21:44:21 IST in Vedansh and 21:45:09 IST in the Swiss Lahiri reference. Gochar now locates a detected transition more precisely.

Panchang and Muhurat transition times may shift. The bundled Ujjain calendars now place Vrishabha Sankranti on 15 May 2025 (previously 14 May), Karka ingress on 17 July 2030 (previously 16 July) and Karthigai Vrat on 5 October 2031 (previously 4 October). Local calendars recalculate for the selected city.

The Moon remains the default for personal Rashifal. Whole-sign houses, mean lunar nodes and Vimshottari rules remain in place. [Verification and limits](../../mobile/src/panchang/KUNDALI_VERIFICATION.md#production-correction) cover the independent comparisons and differences near midnight.
