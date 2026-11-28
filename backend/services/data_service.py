
from backend.services.data_loader import load_data


def get_sales_summary():

    df = load_data()

    return {
        "total_sales": round(float(df["Sales"].sum()), 2),

        "average_sales": round(float(df["Sales"].mean()), 2),

        "total_records": int(len(df)),

        "total_orders": int(df["Order ID"].nunique()),

        "total_customers": int(df["Customer ID"].nunique()),

        "total_products": int(df["Product ID"].nunique())
    }


def get_monthly_sales():

    df = load_data()

    monthly = (
        df.set_index("Order Date")["Sales"]
        .resample("MS")
        .sum()
        .reset_index()
    )

    return [
        {
            "Date": row["Order Date"].strftime("%Y-%m-%d"),
            "Sales": round(float(row["Sales"]), 2)
        }
        for _, row in monthly.iterrows()
    ]


def get_category_sales():

    df = load_data()

    result = df.groupby("Category")["Sales"].sum()

    return [
        {
            "category": str(category),
            "sales": round(float(sales), 2)
        }
        for category, sales in result.items()
    ]


def get_region_sales():

    df = load_data()

    result = df.groupby("Region")["Sales"].sum()

    return [
        {
            "region": str(region),
            "sales": round(float(sales), 2)
        }
        for region, sales in result.items()
    ]

def get_yearly_sales():
    df = load_data()  # uses cached load_data
    yearly = df.groupby("Year")["Sales"].sum().reset_index()
    yearly = yearly.sort_values("Year")
    # Convert to list of records for JSON
    return yearly.to_dict(orient="records")
