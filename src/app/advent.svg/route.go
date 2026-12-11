// GET /advent.svg: today's door of the shipmas advent calendar, the one every clip opens with from
// December 1 to 24, as a small SVG for the homepage and READMEs. A Go Route Handler
// (experimental.goRoutes in next.config.ts); the door follows adventDay in agent/lib/clip-script.ts.
package route

import (
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"
	_ "time/tzdata" // the executable runs with CGO off and may find no zoneinfo on the host
)

const defaultZone = "Europe/Berlin"

func GET(w http.ResponseWriter, r *http.Request) {
	zone := os.Getenv("SHIPMAS_RECAP_TIMEZONE")
	if q := r.URL.Query().Get("tz"); q != "" {
		zone = q
	}
	if zone == "" {
		zone = defaultZone
	}
	loc, err := time.LoadLocation(zone)
	if err != nil {
		http.Error(w, "Unknown time zone", http.StatusBadRequest)
		return
	}

	now := time.Now().In(loc)
	w.Header().Set("Content-Type", "image/svg+xml; charset=utf-8")
	// The door changes at local midnight: let caches keep it until then, at most an hour.
	ttl := int(min(untilMidnight(now), time.Hour).Seconds())
	w.Header().Set("Cache-Control", fmt.Sprintf("public, max-age=%d, s-maxage=%d", ttl, ttl))
	fmt.Fprint(w, badge(label(now)))
}

// label is the badge's text for a moment in the calendar's time zone.
func label(now time.Time) string {
	if now.Month() != time.December || now.Day() > 24 {
		return "Door 1 opens Dec 1"
	}
	left := 24 - now.Day()
	switch left {
	case 0:
		return "Door 24 · Christmas Eve"
	case 1:
		return fmt.Sprintf("Door %d · 1 day to Dec 24", now.Day())
	default:
		return fmt.Sprintf("Door %d · %d days to Dec 24", now.Day(), left)
	}
}

func untilMidnight(now time.Time) time.Duration {
	y, m, d := now.Date()
	return time.Date(y, m, d+1, 0, 0, 0, 0, now.Location()).Sub(now)
}

// badge draws the label in Geist Mono on the site's tokens (DESIGN.md), light or dark with the
// viewer's colour scheme. Mono glyphs are 0.6em wide, so the width follows from the label's length.
func badge(text string) string {
	const size, padX, height = 12.0, 12.0, 28.0
	textWidth := float64(len([]rune(text))) * size * 0.6
	width := textWidth + 2*padX
	return fmt.Sprintf(`<svg xmlns="http://www.w3.org/2000/svg" width="%[1]g" height="%[2]g" viewBox="0 0 %[1]g %[2]g" role="img" aria-label="%[3]s">
<style>
.bg{fill:#ffffff;stroke:#ebebeb}.fg{fill:#171717}
@media (prefers-color-scheme:dark){.bg{fill:#0a0a0a;stroke:#2e2e2e}.fg{fill:#ededed}}
</style>
<rect class="bg" x="0.5" y="0.5" width="%[4]g" height="%[5]g" rx="%[6]g"/>
<text class="fg" x="%[7]g" y="%[8]g" font-family="'Geist Mono',ui-monospace,SFMono-Regular,Menlo,monospace" font-size="%[9]g" textLength="%[10]g" lengthAdjust="spacingAndGlyphs">%[3]s</text>
</svg>`,
		width, height, escape(text), width-1, height-1, (height-1)/2,
		padX, height/2+size*0.35, size, textWidth)
}

func escape(s string) string {
	return strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;", `"`, "&quot;").Replace(s)
}
