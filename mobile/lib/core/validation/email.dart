final _emailShape = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');

/// Whether the text looks like an email. The server has the final say.
bool isValidEmailInput(String text) => _emailShape.hasMatch(text.trim());
