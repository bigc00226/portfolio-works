package ticket

import (
	"sync"
	"time"
)

// JST は日本時間（画面とログの時刻）
var JST = time.FixedZone("JST", 9*60*60)

// Clock は今の時刻
type Clock interface{ Now() time.Time }

// DevClock は開発・テスト用の時計：Set した時刻から進む（Set しなければ今の時刻）
type DevClock struct {
	mu     sync.Mutex
	offset time.Duration
}

func (c *DevClock) Now() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	return time.Now().Add(c.offset).In(JST)
}

// Set は時計を t に合わせる
func (c *DevClock) Set(t time.Time) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.offset = time.Until(t)
}
