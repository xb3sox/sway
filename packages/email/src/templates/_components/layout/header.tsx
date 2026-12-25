import { Img, Section } from "react-email";

interface HeaderProps {
  readonly origin: string;
}

export const Header = ({ origin }: HeaderProps) => {
  return (
    <Section className="pb-6">
      <Img
        // The icon tile is its own background, so it reads on any page.
        src={`${origin}/images/email-icon.png`}
        alt="YOVLO"
        width={48}
        height={48}
        // Styles the alt text shown when pictures are off.
        className="em-logo text-foreground block text-xs leading-4 font-bold"
      />
    </Section>
  );
};
