extends Node
## Trình phát nhạc nền riêng cho từng khu vực (Thiên Cung, Hoa Quả Sơn, Hỏa Diệm Sơn, ...).

var _player: AudioStreamPlayer
var _current_track: String = ""
var muted: bool = false

func _ready() -> void:
	_player = AudioStreamPlayer.new()
	_player.volume_db = -10.0
	add_child(_player)

func play_zone_bgm(zone_id: String) -> void:
	var meta: Dictionary = GameConfig.ZONE_META.get(zone_id, {})
	var path := str(meta.get("bgm", ""))
	if path == "" or path == _current_track:
		return
	if not ResourceLoader.exists(path):
		return
	var stream = load(path)
	if stream is AudioStreamWAV:
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_begin = 0
		stream.loop_end = int(stream.get_length() * stream.mix_rate)
	_current_track = path
	_player.stream = stream
	if not muted:
		_player.play()

func toggle_mute() -> bool:
	muted = not muted
	if muted:
		_player.stop()
	elif _player.stream != null:
		_player.play()
	return muted
