from pathlib import Path

def luminance(hex_color):
    channels = [int(hex_color[i:i+2],16)/255 for i in (1,3,5)]
    linear = [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in channels]
    return sum(a*b for a,b in zip(linear,(.2126,.7152,.0722)))

def test_theme_primary_text_contrast():
    for ink,paper in [("#263b53","#fffdf7"),("#245d8a","#ffffff"),("#8d391f","#fffdf7")]:
        a,b=sorted((luminance(ink),luminance(paper)))
        assert (b+.05)/(a+.05) >= 4.5

def test_theme_is_loaded_last_and_has_motion_and_small_screen_support():
    root=Path(__file__).resolve().parents[1]
    html=(root/"frontend/index.html").read_text(encoding="utf-8")
    css=(root/"frontend/css/school-theme.css").read_text(encoding="utf-8")
    assert html.index("school-theme.css") > html.index("relationships.css")
    assert "prefers-reduced-motion" in css and "max-width:600px" in css
    assert "url(" not in css

def test_short_viewport_menu_cards_can_scroll_without_scrolling_game():
    css=(Path(__file__).resolve().parents[1]/"frontend/css/school-theme.css").read_text(encoding="utf-8")
    assert "max-height:calc(100vh - 32px)" in css
    assert "max-height:calc(100dvh - 32px)" in css
    assert "overflow-y:auto" in css and "overscroll-behavior:contain" in css
