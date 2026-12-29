import '../../subscription/data/subscription_models.dart';

class User {
  const User({
    required this.id,
    required this.phone,
    required this.email,
    required this.name,
    required this.isAdmin,
    required this.currency,
    required this.salaryDay,
    required this.onboarded,
    this.locale = 'ar',
    this.theme = 'system',
    this.twoFactor = false,
  });

  factory User.fromJson(Map<String, Object?> json) => User(
    id: json['id']! as String,
    phone: json['phone'] as String?,
    email: json['email'] as String?,
    name: json['name'] as String?,
    isAdmin: json['role'] == 'ADMIN',
    currency: json['currency']! as String,
    salaryDay: json['salaryDay'] as int?,
    onboarded: json['onboarded']! as bool,
    locale: json['locale'] == 'en' ? 'en' : 'ar',
    theme: switch (json['theme']) {
      'light' => 'light',
      'dark' => 'dark',
      _ => 'system',
    },
    twoFactor: json['twoFactor'] == true,
  );

  final String id;
  final String? phone;
  final String? email;
  final String? name;
  final bool isAdmin;
  final String currency;
  final int? salaryDay;
  final bool onboarded;
  final String locale;
  final String theme;
  final bool twoFactor;
}

class Me {
  const Me({required this.user, required this.subscription});

  factory Me.fromJson(Map<String, Object?> json) => Me(
    user: User.fromJson(json['user']! as Map<String, Object?>),
    subscription: Subscription.fromJson(
      json['subscription']! as Map<String, Object?>,
    ),
  );

  final User user;
  final Subscription subscription;

  Me copyWith({User? user, Subscription? subscription}) => Me(
    user: user ?? this.user,
    subscription: subscription ?? this.subscription,
  );
}

class CodeSent {
  const CodeSent({required this.phone, required this.resendInSeconds});

  final String phone;
  final int resendInSeconds;
}

/// Which sign-in methods the server offers. A field an older server does not
/// send counts as available, except Google, which must be switched on.
class SignInMethods {
  const SignInMethods({
    this.phone = true,
    this.email = true,
    this.password = true,
    this.google = true,
    this.phonePasswordOnly = false,
  });

  factory SignInMethods.fromJson(Map<String, Object?> json) => SignInMethods(
    phone: json['phone'] != false,
    email: json['email'] != false,
    password: json['password'] != false,
    google: json['google'] == true,
    phonePasswordOnly: json['phoneSignUp'] == 'password',
  );

  static const all = SignInMethods();

  /// Shown while the answer is unknown or could not be fetched. Google stays
  /// hidden until the server says it is set up.
  static const unknown = SignInMethods(google: false);

  final bool phone;
  final bool email;
  final bool password;
  final bool google;

  /// SMS codes are off, so a phone account is made with the number and a
  /// password. An older server that does not say counts as code sign-up.
  final bool phonePasswordOnly;

  SignInMethods withoutGoogle() => SignInMethods(
    phone: phone,
    email: email,
    password: password,
    google: false,
    phonePasswordOnly: phonePasswordOnly,
  );
}
