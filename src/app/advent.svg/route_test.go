package route

import (
	"strings"
	"testing"
	"time"
)

func TestLabel(t *testing.T) {
	berlin, _ := time.LoadLocation("Europe/Berlin")
	cases := map[string]string{
		"2026-11-30T23:59:00": "Door 1 opens Dec 1",
		"2026-12-01T00:00:00": "Door 1 · 23 days to Dec 24",
		"2026-12-11T09:00:00": "Door 11 · 13 days to Dec 24",
		"2026-12-23T12:00:00": "Door 23 · 1 day to Dec 24",
		"2026-12-24T18:00:00": "Door 24 · Christmas Eve",
		"2026-12-25T00:00:00": "Door 1 opens Dec 1",
	}
	for at, want := range cases {
		now, err := time.ParseInLocation("2006-01-02T15:04:05", at, berlin)
		if err != nil {
			t.Fatal(err)
		}
		if got := label(now); got != want {
			t.Errorf("label(%s) = %q, want %q", at, got, want)
		}
	}
}

func TestUntilMidnight(t *testing.T) {
	berlin, _ := time.LoadLocation("Europe/Berlin")
	now := time.Date(2026, 12, 11, 23, 30, 0, 0, berlin)
	if got := untilMidnight(now); got != 30*time.Minute {
		t.Errorf("untilMidnight = %v, want 30m", got)
	}
}

func TestBadgeEscapes(t *testing.T) {
	if svg := badge(`<a & "b">`); strings.Contains(svg, `<a & "b">`) {
		t.Error("badge did not escape its text")
	}
}
