import { Img, Section } from "react-email";

interface HeaderProps {
  readonly origin: string;
}

export const Header = ({ origin }: HeaderProps) => {
  return (
    <Section className="pb-6">
      <Img
        src={`${origin}/images/logo-text.png`}
        alt="YOVLO"
        height={36}
        className="block"
      />
    </Section>
  );
};
