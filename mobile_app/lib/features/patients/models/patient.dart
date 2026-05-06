class Patient {
  final int id;
  final String name;
  final String? phone;
  final String? status;

  Patient({
    required this.id,
    required this.name,
    this.phone,
    this.status,
  });

  factory Patient.fromJson(Map<String, dynamic> json) {
    return Patient(
      id: json['id'],
      name: json['name'] ?? '',
      phone: json['phone'],
      status: json['status'],
    );
  }
}
