"""中古車の買取査定（架空の車種・合成データ）"""
# lightgbm の DLL が使う OpenMP（vcomp140.dll）は、scikit-learn の wheel に同梱されていて import のときに読み込まれる。
# この PC には Visual C++ の再頒布パッケージがないので、lightgbm より先に読み込んでおく（何もコピーしない）
import sklearn  # noqa: F401
