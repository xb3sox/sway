import { Link, Section, Text } from "react-email";

interface FooterProps {
  readonly origin?: string | null;
  readonly productName: string;
}

export const Footer = ({ origin, productName }: FooterProps) => {
  if (!origin) return null;

  return (
    <Section className="pt-6">
      <Text className="em-muted text-muted-foreground m-0 text-xs leading-normal">
        <Link
          href={origin}
          className="em-muted text-muted-foreground"
          style={{ textDecoration: "underline" }}
        >
          {productName}
        </Link>
      </Text>
    </Section>
  );
};
