import FormationCard from "../components/formation/FormationCard";

// Dans le JSX :
<div className="formations-grid">
    {formations.map((formation) => (
        <FormationCard
            key={formation.id}
            formation={formation}
            progression={0}
            onClick={(item) => {
                navigate(`/espace-apprentissage/${item.id}`);
            }}
        />
    ))}
</div>