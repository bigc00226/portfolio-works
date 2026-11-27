"""コールセンターの入電予測と人員計画（Prophet・アーラン C）"""
import logging

# prophet の import 時のお知らせ（グラフ用の plotly を入れていない）を出さない
logging.getLogger("prophet.plot").setLevel(logging.CRITICAL)
