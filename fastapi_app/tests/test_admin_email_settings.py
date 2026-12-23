import unittest

from pydantic import ValidationError

from fastapi_app.routes.admin_dashboard import EmailSettingsUpdate


class EmailSettingsUpdateTests(unittest.TestCase):
    def test_rejects_invalid_smtp_hostname(self):
        with self.assertRaisesRegex(
            ValidationError, "Enter a valid SMTP hostname or IP address"
        ):
            EmailSettingsUpdate(
                smtpHost="abc@123",
                smtpPort="587",
                fromAddress="noreply@example.com",
            )

    def test_rejects_special_characters_in_smtp_hostname(self):
        with self.assertRaisesRegex(
            ValidationError, "Enter a valid SMTP hostname or IP address"
        ):
            EmailSettingsUpdate(
                smtpHost="smtp@#$%",
                smtpPort="587",
                fromAddress="noreply@example.com",
            )

    def test_accepts_valid_smtp_hostname(self):
        settings = EmailSettingsUpdate(
            smtpHost="smtp.example.com",
            smtpPort="587",
            fromAddress="noreply@example.com",
        )
        self.assertEqual(settings.smtpHost, "smtp.example.com")

    def test_rejects_invalid_smtp_port_characters(self):
        for port in ("abc", "@#$"):
            with self.subTest(port=port):
                with self.assertRaisesRegex(
                    ValidationError,
                    "SMTP Port must be a whole number between 1 and 65534",
                ):
                    EmailSettingsUpdate(
                        smtpHost="smtp.example.com",
                        smtpPort=port,
                        fromAddress="noreply@example.com",
                    )

    def test_rejects_out_of_range_smtp_ports(self):
        for port in ("0", "65535", "65536", "-1"):
            with self.subTest(port=port):
                with self.assertRaisesRegex(
                    ValidationError,
                    "SMTP Port must be a whole number between 1 and 65534",
                ):
                    EmailSettingsUpdate(
                        smtpHost="smtp.example.com",
                        smtpPort=port,
                        fromAddress="noreply@example.com",
                    )

    def test_accepts_smtp_port_boundary_values(self):
        for port in ("1", "65534"):
            with self.subTest(port=port):
                settings = EmailSettingsUpdate(
                    smtpHost="smtp.example.com",
                    smtpPort=port,
                    fromAddress="noreply@example.com",
                )
                self.assertEqual(settings.smtpPort, port)

    def test_rejects_invalid_from_email_addresses(self):
        for address in ("test@", "test.com", "test@@gmail.com"):
            with self.subTest(address=address):
                with self.assertRaisesRegex(
                    ValidationError, "Enter a valid From Email Address"
                ):
                    EmailSettingsUpdate(
                        smtpHost="smtp.example.com",
                        smtpPort="587",
                        fromAddress=address,
                    )

    def test_accepts_uppercase_from_email_address(self):
        settings = EmailSettingsUpdate(
            smtpHost="smtp.gmail.com",
            smtpPort="587",
            fromAddress="TEST@GMAIL.COM",
        )

        self.assertEqual(settings.fromAddress, "test@gmail.com")

    def test_rejects_blank_required_email_configuration_fields(self):
        with self.assertRaises(ValidationError) as context:
            EmailSettingsUpdate(
                smtpHost="   ",
                smtpPort="",
                fromAddress="   ",
            )

        messages = {error["msg"] for error in context.exception.errors()}
        self.assertIn("Value error, SMTP Host is required", messages)
        self.assertIn("Value error, SMTP Port is required", messages)
        self.assertIn("Value error, From Email Address is required", messages)

    def test_trims_email_configuration_fields(self):
        settings = EmailSettingsUpdate(
            smtpHost="  smtp.gmail.com  ",
            smtpPort="  587  ",
            fromAddress="  Admin@Example.com  ",
        )

        self.assertEqual(settings.smtpHost, "smtp.gmail.com")
        self.assertEqual(settings.smtpPort, "587")
        self.assertEqual(settings.fromAddress, "admin@example.com")

    def test_send_test_email_payload_rejects_invalid_smtp_details(self):
        with self.assertRaises(ValidationError) as context:
            EmailSettingsUpdate(
                smtpHost="abc@123",
                smtpPort="@#$",
                fromAddress="noreply@example.com",
            )

        errors_by_field = {
            error["loc"][-1]: error["msg"] for error in context.exception.errors()
        }
        self.assertEqual(
            errors_by_field["smtpHost"],
            "Value error, Enter a valid SMTP hostname or IP address",
        )
        self.assertEqual(
            errors_by_field["smtpPort"],
            "Value error, SMTP Port must be a whole number between 1 and 65534",
        )

    def test_send_test_email_payload_rejects_blank_fields(self):
        with self.assertRaises(ValidationError) as context:
            EmailSettingsUpdate(smtpHost="", smtpPort="", fromAddress="")

        errors_by_field = {
            error["loc"][-1]: error["msg"] for error in context.exception.errors()
        }
        self.assertEqual(
            errors_by_field["smtpHost"], "Value error, SMTP Host is required"
        )
        self.assertEqual(errors_by_field["smtpPort"], "Value error, SMTP Port is required")
        self.assertEqual(
            errors_by_field["fromAddress"],
            "Value error, From Email Address is required",
        )


if __name__ == "__main__":
    unittest.main()
