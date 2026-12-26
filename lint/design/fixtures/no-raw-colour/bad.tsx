export const fixtures = (
	<div>
		<p style={{ color: "#ff0000" }}>a</p> {/* expect: no-raw-colour */}
		<p style={{ color: "#f00" }}>a</p> {/* expect: no-raw-colour */}
		<p style={{ color: "#1234" }}>a</p> {/* expect: no-raw-colour */}
		<p style={{ background: "#12345678" }}>a</p> {/* expect: no-raw-colour */}
		<p style={{ color: "red" }}>a</p> {/* expect: no-raw-colour */}
		<p className="bg-[#fff]">a</p> {/* expect: no-raw-colour */}
		<p className="text-[rgb(0_0_0)]">a</p> {/* expect: no-raw-colour */}
		<svg fill="#abc" aria-hidden="true" /> {/* expect: no-raw-colour */}
	</div>
);
